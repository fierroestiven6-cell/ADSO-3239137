<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('information_requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('idempotency_key')->unique();
            $table->string('full_name', 150);
            $table->string('document_type', 30);
            $table->string('document_number', 30);
            $table->string('email', 254);
            $table->string('phone', 25);
            $table->string('message', 500);
            $table->timestamps();

            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('information_requests');
    }
};
