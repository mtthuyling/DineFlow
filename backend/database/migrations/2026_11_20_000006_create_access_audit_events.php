<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('access_audit_events', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('actor_id');
            $table->unsignedBigInteger('subject_id');
            $table->string('event', 40);
            $table->json('changes');
            $table->timestamp('created_at');
            $table->index(['subject_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('access_audit_events');
    }
};
