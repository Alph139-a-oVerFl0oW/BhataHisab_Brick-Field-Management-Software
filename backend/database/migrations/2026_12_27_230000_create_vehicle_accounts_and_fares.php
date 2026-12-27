<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vehicles', function (Blueprint $t) {
            $t->id();
            $t->string('name', 60)->unique();
            $t->string('driver', 120)->nullable();
            $t->string('phone', 30)->nullable();
            $t->boolean('active')->default(true);
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        // income or expense of a vehicle; took and gave are the owner's own money and have no vehicle
        Schema::create('vehicle_entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('vehicle_id')->nullable()->constrained('vehicles');
            $t->date('date')->index();
            $t->string('kind', 10);
            $t->decimal('amount', 14, 2);
            $t->string('details', 300)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('fares', function (Blueprint $t) {
            $t->id();
            $t->string('place', 160)->unique();
            $t->string('area', 80)->nullable();
            $t->decimal('fare', 14, 2);
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['fares', 'vehicle_entries', 'vehicles'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
