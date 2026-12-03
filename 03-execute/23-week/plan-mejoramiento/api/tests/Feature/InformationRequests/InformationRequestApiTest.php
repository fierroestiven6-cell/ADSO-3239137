<?php

namespace Tests\Feature\InformationRequests;

use App\Exceptions\InformationRequestIdempotencyConflict;
use App\Models\InformationRequest;
use App\Services\InformationRequestRegistrar;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Mockery\MockInterface;
use Tests\TestCase;

class InformationRequestApiTest extends TestCase
{
    public function test_public_request_returns_the_real_receipt_fields_from_the_registrar(): void
    {
        $record = new InformationRequest;
        $record->setAttribute('id', '239134b7-b555-4eeb-bebb-8fd4a09d92c3');
        $record->setAttribute('created_at', Carbon::parse('2026-11-30T14:30:00Z'));

        $this->mock(InformationRequestRegistrar::class, function (MockInterface $mock) use ($record): void {
            $mock->shouldReceive('register')
                ->once()
                ->andReturn($record);
        });

        $this->postJson('/api/information-requests', $this->validPayload())
            ->assertCreated()
            ->assertJsonPath('message', 'Solicitud recibida correctamente.')
            ->assertJsonPath('data.id', $record->id)
            ->assertJsonPath('data.created_at', $record->created_at->toIso8601String())
            ->assertJsonMissingPath('data.email');
    }

    public function test_public_request_validates_required_and_formatted_fields_in_spanish(): void
    {
        $this->postJson('/api/information-requests', [
            'idempotency_key' => 'not-a-uuid',
            'full_name' => '',
            'document_type' => 'INVALID',
            'document_number' => '***',
            'email' => 'correo-invalido',
            'phone' => 'abc',
            'message' => str_repeat('x', 501),
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([
                'idempotency_key',
                'full_name',
                'document_type',
                'document_number',
                'email',
                'phone',
                'message',
            ])
            ->assertJsonPath('errors.full_name.0', 'Este campo es obligatorio.');
    }

    public function test_honeypot_field_is_rejected(): void
    {
        $this->postJson('/api/information-requests', [
            ...$this->validPayload(),
            'website' => 'https://spam.invalid',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['website']);
    }

    public function test_phone_must_arrive_normalized_as_e164(): void
    {
        $this->postJson('/api/information-requests', [
            ...$this->validPayload(),
            'phone' => '3001234567',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['phone'])
            ->assertJsonPath(
                'errors.phone.0',
                'El teléfono debe estar normalizado en formato internacional E.164.'
            );
    }

    public function test_idempotency_key_conflict_returns_a_safe_duplicate_message(): void
    {
        $this->mock(InformationRequestRegistrar::class, function (MockInterface $mock): void {
            $mock->shouldReceive('register')
                ->once()
                ->andThrow(new InformationRequestIdempotencyConflict);
        });

        $this->postJson('/api/information-requests', $this->validPayload())
            ->assertConflict()
            ->assertJsonPath('code', 'IDEMPOTENCY_KEY_REUSED')
            ->assertJsonPath('message', 'Esta solicitud ya fue recibida. Verifica antes de enviarla nuevamente.');
    }

    public function test_missing_request_table_is_reported_without_database_details(): void
    {
        $pdoException = new \PDOException('SQLSTATE[42S02]: Table does not exist', 1146);
        $pdoException->errorInfo = ['42S02', 1146, 'private table details'];
        $queryException = new QueryException(
            'mysql',
            'select * from `information_requests` where `idempotency_key` = ?',
            [],
            $pdoException
        );

        $this->mock(InformationRequestRegistrar::class, function (MockInterface $mock) use ($queryException): void {
            $mock->shouldReceive('register')->once()->andThrow($queryException);
        });

        $this->postJson('/api/information-requests', $this->validPayload())
            ->assertStatus(503)
            ->assertJsonPath('code', 'INFORMATION_REQUEST_SCHEMA_NOT_READY')
            ->assertJsonPath('message', 'El registro de solicitudes todavía no está activado. Se requiere autorizar la migración pendiente.')
            ->assertJsonStructure(['tracking_id'])
            ->assertJsonMissing(['private table details'])
            ->assertJsonMissingPath('data.id');
    }

    public function test_unmigrated_test_database_reports_schema_not_ready_without_writing_a_record(): void
    {
        $this->postJson('/api/information-requests', $this->validPayload())
            ->assertStatus(503)
            ->assertJsonPath('code', 'INFORMATION_REQUEST_SCHEMA_NOT_READY')
            ->assertJsonPath('message', 'El registro de solicitudes todavía no está activado. Se requiere autorizar la migración pendiente.')
            ->assertJsonStructure(['tracking_id'])
            ->assertJsonMissingPath('data.id');
    }

    public function test_storage_connection_failure_returns_a_tracked_safe_response(): void
    {
        $pdoException = new \PDOException('private connection details', 2002);
        $pdoException->errorInfo = ['HY000', 2002, 'private connection details'];
        $queryException = new QueryException('mysql', 'select 1', [], $pdoException);

        $this->mock(InformationRequestRegistrar::class, function (MockInterface $mock) use ($queryException): void {
            $mock->shouldReceive('register')->once()->andThrow($queryException);
        });

        $this->postJson('/api/information-requests', $this->validPayload())
            ->assertStatus(503)
            ->assertJsonPath('code', 'INFORMATION_REQUEST_STORAGE_UNAVAILABLE')
            ->assertJsonPath('message', 'No fue posible guardar tu solicitud. El equipo técnico debe revisar el servicio.')
            ->assertJsonStructure(['tracking_id'])
            ->assertJsonMissing(['private connection details']);
    }

    public function test_unexpected_failure_never_returns_a_false_success_or_exception_details(): void
    {
        $this->mock(InformationRequestRegistrar::class, function (MockInterface $mock): void {
            $mock->shouldReceive('register')
                ->once()
                ->andThrow(new \RuntimeException('private internal detail'));
        });

        $this->postJson('/api/information-requests', $this->validPayload())
            ->assertStatus(500)
            ->assertJsonPath('code', 'INFORMATION_REQUEST_UNEXPECTED')
            ->assertJsonStructure(['tracking_id'])
            ->assertJsonMissing(['private internal detail'])
            ->assertJsonMissingPath('data.id');
    }

    public function test_public_request_endpoint_is_rate_limited(): void
    {
        for ($attempt = 0; $attempt < 3; $attempt++) {
            $this->postJson('/api/information-requests', [])->assertUnprocessable();
        }

        $this->postJson('/api/information-requests', [])
            ->assertTooManyRequests();
    }

    public function test_public_website_origin_can_preflight_the_create_request(): void
    {
        $this->call('OPTIONS', '/api/information-requests', [], [], [], [
            'HTTP_ORIGIN' => 'http://localhost:4177',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
            'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'content-type,accept',
        ])
            ->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:4177');
    }

    /** @return array<string, string> */
    private function validPayload(): array
    {
        return [
            'idempotency_key' => '239134b7-b555-4eeb-bebb-8fd4a09d92c3',
            'full_name' => 'María Fernanda Rojas',
            'document_type' => 'CC',
            'document_number' => '1234567890',
            'email' => 'maria@example.com',
            'phone' => '+573001234567',
            'message' => 'Quisiera conocer más sobre el proceso.',
        ];
    }
}
