<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sales', fn (Blueprint $t) => $t->date('deliver_on')->nullable()->index()); // when the remaining bricks should go
        Schema::table('parties', function (Blueprint $t) {
            $t->date('pay_on')->nullable()->index(); // when the customer promised to pay
            $t->string('due_note', 300)->nullable();
        });
        Schema::table('bills', fn (Blueprint $t) => $t->decimal('deduction', 14, 2)->nullable()); // taken off the bill; amount is what is left
        Schema::table('entries', function (Blueprint $t) {
            $t->foreignId('bill_id')->nullable()->constrained()->nullOnDelete(); // the bill this payment was written with
            $t->string('receipt', 10)->nullable(); // sale, due or advance: what a customer's money was for
            $t->decimal('due_before', 14, 2)->nullable();
        });
        Schema::table('deliveries', function (Blueprint $t) {
            $t->string('address', 300)->nullable();
            $t->string('driver_phone', 30)->nullable();
            $t->decimal('fare', 14, 2)->nullable();
            $t->foreignId('entry_id')->nullable()->constrained()->nullOnDelete(); // the cash paid for the fare
        });
        // Part of a customer's receipt that is set against a challan
        Schema::create('allocations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('entry_id')->constrained()->cascadeOnDelete();
            $t->foreignId('sale_id')->constrained()->cascadeOnDelete();
            $t->decimal('amount', 14, 2);
            $t->timestamps();
        });
        // Photos and PDFs of receipts. The files are in storage/app/documents
        Schema::create('documents', function (Blueprint $t) {
            $t->id();
            $t->foreignId('entry_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('bill_id')->nullable()->constrained()->nullOnDelete();
            $t->string('file', 80);
            $t->string('name', 160);
            $t->string('mime', 40);
            $t->unsignedInteger('size');
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents');
        Schema::dropIfExists('allocations');
        Schema::table('deliveries', function (Blueprint $t) {
            $t->dropConstrainedForeignId('entry_id');
            $t->dropColumn(['address', 'driver_phone', 'fare']);
        });
        Schema::table('entries', function (Blueprint $t) {
            $t->dropConstrainedForeignId('bill_id');
            $t->dropColumn(['receipt', 'due_before']);
        });
        Schema::table('bills', fn (Blueprint $t) => $t->dropColumn('deduction'));
        Schema::table('parties', fn (Blueprint $t) => $t->dropColumn(['pay_on', 'due_note']));
        Schema::table('sales', fn (Blueprint $t) => $t->dropColumn('deliver_on'));
    }
};
