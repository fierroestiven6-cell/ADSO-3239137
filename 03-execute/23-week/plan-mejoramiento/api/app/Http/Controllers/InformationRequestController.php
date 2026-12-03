<?php

namespace App\Http\Controllers;

use App\Exceptions\InformationRequestIdempotencyConflict;
use App\Services\InformationRequestRegistrar;
use Illuminate\Database\ConnectionException;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use PDOException;
use Throwable;

class InformationRequestController extends Controller
{
    public function store(
        Request $request,
        InformationRequestRegistrar $registrar
    ): JsonResponse {
        $validated = $request->validate([
            'idempotency_key' => ['required', 'uuid'],
            'full_name' => ['required', 'string', 'max:150'],
            'document_type' => ['required', Rule::in(['CC', 'TI', 'CE', 'PA', 'PEP', 'PPT', 'OTRO'])],
            'document_number' => ['required', 'string', 'max:30', 'regex:/^[A-Za-z0-9. -]+$/'],
            'email' => ['required', 'string', 'email:rfc', 'max:254'],
            'phone' => ['required', 'string', 'max:16', 'regex:/^\+[1-9][0-9]{1,14}$/'],
            'message' => ['required', 'string', 'max:500'],
            'website' => ['prohibited'],
        ], [
            'required' => 'Este campo es obligatorio.',
            'idempotency_key.uuid' => 'No fue posible validar el envío. Actualiza el formulario e inténtalo de nuevo.',
            'email.email' => 'Ingresa un correo electrónico válido.',
            'max' => 'Este campo supera la longitud permitida.',
            'document_type.in' => 'Selecciona un tipo de documento válido.',
            'document_number.regex' => 'El número de documento contiene caracteres no válidos.',
            'phone.regex' => 'El teléfono debe estar normalizado en formato internacional E.164.',
            'website.prohibited' => 'No fue posible procesar la solicitud.',
        ]);

        unset($validated['website']);

        try {
            $informationRequest = $registrar->register($validated);
        } catch (InformationRequestIdempotencyConflict) {
            return response()->json([
                'code' => 'IDEMPOTENCY_KEY_REUSED',
                'message' => 'Esta solicitud ya fue recibida. Verifica antes de enviarla nuevamente.',
            ], 409);
        } catch (Throwable $exception) {
            $trackingId = (string) Str::uuid();
            $failure = $this->classifyStorageFailure($exception);

            Log::error('Public information request registration failed.', [
                'tracking_id' => $trackingId,
                'category' => $failure['category'],
                'exception' => $exception::class,
                'sql_state' => $failure['sql_state'],
                'error_code' => (string) $exception->getCode(),
                'source_file' => basename($exception->getFile()),
                'source_line' => $exception->getLine(),
            ]);

            return response()->json([
                'code' => $failure['code'],
                'message' => $failure['message'],
                'tracking_id' => $trackingId,
            ], $failure['status']);
        }

        return response()->json([
            'message' => 'Solicitud recibida correctamente.',
            'data' => [
                'id' => $informationRequest->id,
                'created_at' => $informationRequest->created_at?->toIso8601String(),
            ],
        ], 201);
    }

    /**
     * @return array{category: string, code: string, message: string, status: int, sql_state: ?string}
     */
    private function classifyStorageFailure(Throwable $exception): array
    {
        $previous = $exception->getPrevious();
        $errorInfo = $exception instanceof QueryException
            ? $exception->errorInfo
            : ($previous instanceof PDOException ? $previous->errorInfo : null);
        $sqlState = isset($errorInfo[0])
            ? (string) $errorInfo[0]
            : ((string) $exception->getCode() !== '' ? (string) $exception->getCode() : null);
        $driverCode = (int) ($errorInfo[1] ?? 0);

        if ($exception instanceof QueryException) {
            $message = strtolower($exception->getMessage());
            $missingTable = $driverCode === 1146
                || in_array($sqlState, ['42S02', '42P01'], true)
                || str_contains($message, 'no such table');

            if ($missingTable) {
                return [
                    'category' => 'schema_not_ready',
                    'code' => 'INFORMATION_REQUEST_SCHEMA_NOT_READY',
                    'message' => 'El registro de solicitudes todavía no está activado. Se requiere autorizar la migración pendiente.',
                    'status' => 503,
                    'sql_state' => $sqlState,
                ];
            }

            return [
                'category' => 'storage_unavailable',
                'code' => 'INFORMATION_REQUEST_STORAGE_UNAVAILABLE',
                'message' => 'No fue posible guardar tu solicitud. El equipo técnico debe revisar el servicio.',
                'status' => 503,
                'sql_state' => $sqlState,
            ];
        }

        if ($exception instanceof ConnectionException || $exception instanceof PDOException) {
            return [
                'category' => 'storage_unavailable',
                'code' => 'INFORMATION_REQUEST_STORAGE_UNAVAILABLE',
                'message' => 'No fue posible guardar tu solicitud. El equipo técnico debe revisar el servicio.',
                'status' => 503,
                'sql_state' => $sqlState,
            ];
        }

        return [
            'category' => 'unexpected',
            'code' => 'INFORMATION_REQUEST_UNEXPECTED',
            'message' => 'Ocurrió un inconveniente inesperado. Inténtalo nuevamente más tarde.',
            'status' => 500,
            'sql_state' => $sqlState,
        ];
    }
}
