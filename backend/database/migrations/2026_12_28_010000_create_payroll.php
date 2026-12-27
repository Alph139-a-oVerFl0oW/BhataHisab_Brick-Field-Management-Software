<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payroll_staff', function (Blueprint $t) {
            $t->id();
            $t->foreignId('party_id')->unique()->constrained('parties');
            $t->string('designation', 120)->nullable();
            $t->decimal('base', 14, 2);
            $t->char('start_month', 7);
            $t->boolean('active')->default(true);
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        // One person, one month. Written when something is changed by hand or when the salary is paid; the figures of a paid month stay as they were
        Schema::create('payslips', function (Blueprint $t) {
            $t->id();
            $t->foreignId('party_id')->constrained('parties');
            $t->char('month', 7);
            $t->string('designation', 120)->nullable();
            $t->decimal('base', 14, 2)->nullable();
            $t->decimal('absent', 4, 1)->default(0);
            $t->decimal('bonus', 14, 2)->default(0);
            $t->decimal('cut', 14, 2)->default(0);
            $t->string('note', 300)->nullable();
            $t->decimal('taken', 14, 2)->nullable();
            $t->decimal('paid', 14, 2)->nullable();
            $t->decimal('carry', 14, 2)->default(0);
            $t->date('paid_on')->nullable();
            $t->foreignId('paid_by')->nullable()->constrained('users');
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
            $t->unique(['party_id', 'month']);
        });
        Schema::table('entries', fn (Blueprint $t) => $t->foreignId('payslip_id')->nullable()->constrained('payslips')); // the paid salary this money belongs to
    }

    public function down(): void
    {
        Schema::table('entries', fn (Blueprint $t) => $t->dropConstrainedForeignId('payslip_id'));
        Schema::dropIfExists('payslips');
        Schema::dropIfExists('payroll_staff');
    }
};
