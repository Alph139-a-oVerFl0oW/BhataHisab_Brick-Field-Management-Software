<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('phones', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120);
            $t->string('place', 300)->nullable();
            $t->string('job', 80)->nullable();
            $t->string('phone', 30);
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('phones');
    }
};
