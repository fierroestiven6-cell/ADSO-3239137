<?php

namespace App\Services;

use App\Exceptions\InformationRequestIdempotencyConflict;
use App\Models\InformationRequest;
use Illuminate\Database\QueryException;

class InformationRequestRegistrar
{
    /**
     * @param  array<string, string>  $data
     */
    public function register(array $data): InformationRequest
    {
        $key = $data['idempotency_key'];
        $payload = $data;
        unset($payload['idempotency_key']);

        $existing = InformationRequest::query()
            ->where('idempotency_key', $key)
            ->first();

        if ($existing) {
            return $this->returnMatchingRequest($existing, $payload);
        }

        try {
            return InformationRequest::create($data);
        } catch (QueryException $exception) {
            // A concurrent retry can win the unique-key insert between the read and insert.
            $existing = InformationRequest::query()
                ->where('idempotency_key', $key)
                ->first();

            if (! $existing) {
                throw $exception;
            }

            return $this->returnMatchingRequest($existing, $payload);
        }
    }

    /**
     * @param  array<string, string>  $payload
     */
    private function returnMatchingRequest(
        InformationRequest $existing,
        array $payload
    ): InformationRequest {
        $storedPayload = $existing->only([
            'full_name',
            'document_type',
            'document_number',
            'email',
            'phone',
            'message',
        ]);

        if ($storedPayload !== $payload) {
            throw new InformationRequestIdempotencyConflict;
        }

        return $existing;
    }
}
