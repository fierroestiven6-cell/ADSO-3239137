<?php

namespace App\Models;

use App\Models\Concerns\UsesUuidV4;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'idempotency_key',
    'full_name',
    'document_type',
    'document_number',
    'email',
    'phone',
    'message',
])]
class InformationRequest extends Model
{
    use UsesUuidV4;
}
