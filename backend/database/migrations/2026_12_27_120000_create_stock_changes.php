<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Corrections of the brick stock, each with its reason. Above zero adds, below zero takes away. */
    public function up(): void
    {
        Schema::create('stock_changes', function (Blueprint $t) {
            $t->id();
            $t->date('date')->index();
            $t->string('brick_type', 60)->nullable(); // empty for raw bricks
            $t->integer('qty');
            $t->string('reason', 300);
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_changes');
    }
};
