<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** What a customer owed before the app. It is a due like any other, but not a sale of this year. */
    public function up(): void
    {
        Schema::table('sales', fn (Blueprint $t) => $t->boolean('opening')->default(false));
    }

    public function down(): void
    {
        Schema::table('sales', fn (Blueprint $t) => $t->dropColumn('opening'));
    }
};
