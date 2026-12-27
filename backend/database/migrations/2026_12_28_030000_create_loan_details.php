<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** When money that was given or taken comes back, and who saw it. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('loan_details', function (Blueprint $t) {
            $t->id();
            $t->foreignId('entry_id')->unique()->constrained('entries')->cascadeOnDelete();
            $t->date('return_on')->nullable();
            $t->string('witness1', 120)->nullable();
            $t->string('witness2', 120)->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loan_details');
    }
};
