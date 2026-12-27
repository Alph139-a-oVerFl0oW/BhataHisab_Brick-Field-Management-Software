<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** How a salary is paid. The employee keeps the usual way; a paid month keeps the way it was paid. */
return new class extends Migration
{
    private const COLUMNS = ['method', 'bank_name', 'bank_branch', 'account_name', 'account_no'];

    public function up(): void
    {
        foreach (['payroll_staff', 'payslips'] as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->string('method', 10)->nullable(); // bank, or empty for cash
                $t->string('bank_name', 120)->nullable();
                $t->string('bank_branch', 120)->nullable();
                $t->string('account_name', 120)->nullable();
                $t->string('account_no', 60)->nullable();
            });
        }
    }

    public function down(): void
    {
        foreach (['payroll_staff', 'payslips'] as $table) {
            Schema::table($table, fn (Blueprint $t) => $t->dropColumn(self::COLUMNS));
        }
    }
};
