<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $t) {
            $t->string('key', 60)->primary();
            $t->text('value')->nullable();
        });
        Schema::create('users', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120);
            $t->string('username', 40)->unique();
            $t->string('password');
            $t->string('role', 20);
            $t->boolean('active')->default(true);
            $t->timestamps();
        });
        Schema::create('personal_access_tokens', function (Blueprint $t) {
            $t->id();
            $t->string('tokenable_type', 120);
            $t->unsignedBigInteger('tokenable_id');
            $t->text('name');
            $t->string('token', 64)->unique();
            $t->text('abilities')->nullable();
            $t->timestamp('last_used_at')->nullable();
            $t->timestamp('expires_at')->nullable()->index();
            $t->timestamps();
            $t->index(['tokenable_type', 'tokenable_id']);
        });
        Schema::create('seasons', function (Blueprint $t) {
            $t->id();
            $t->string('name', 40)->unique();
            $t->date('start_date');
            $t->date('end_date');
        });
        // A round is one full trip of the fire around the kiln
        Schema::create('rounds', function (Blueprint $t) {
            $t->id();
            $t->string('name', 60);
            $t->date('start_date');
            $t->date('end_date')->nullable();
            $t->string('note', 300)->nullable();
            $t->timestamps();
        });
        Schema::create('categories', function (Blueprint $t) {
            $t->string('id', 40)->primary();
            $t->string('name', 80);
            $t->string('kind', 3);
            $t->string('party_type', 20)->nullable();
            $t->unsignedInteger('sort')->default(500);
            $t->boolean('active')->default(true);
        });
        Schema::create('parties', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120);
            $t->string('type', 20);
            $t->string('phone', 30)->nullable();
            $t->string('place', 300)->nullable();
            $t->text('terms')->nullable();
            $t->boolean('active')->default(true);
            $t->string('source', 40)->nullable();
            $t->timestamps();
            $t->unique(['name', 'type']);
        });
        Schema::create('sales', function (Blueprint $t) {
            $t->id();
            $t->string('no', 40)->unique();
            $t->date('date')->index();
            $t->foreignId('customer_id')->constrained('parties');
            $t->decimal('transport', 14, 2)->default(0);
            $t->decimal('discount', 14, 2)->default(0);
            $t->decimal('total', 14, 2);
            $t->string('area', 80)->nullable()->index();
            $t->string('vehicle', 60)->nullable();
            $t->string('address', 300)->nullable();
            $t->text('note')->nullable();
            $t->string('source', 40)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('sale_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_id')->constrained()->cascadeOnDelete();
            $t->string('type', 60);
            $t->decimal('qty', 14, 0);
            $t->decimal('rate', 14, 2)->default(0);
        });
        Schema::create('deliveries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_id')->constrained()->cascadeOnDelete();
            $t->date('date')->index();
            $t->string('vehicle', 60)->nullable();
            $t->string('driver', 120)->nullable();
            $t->string('note', 300)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('delivery_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('delivery_id')->constrained()->cascadeOnDelete();
            $t->string('type', 60);
            $t->decimal('qty', 14, 0);
        });
        Schema::create('bills', function (Blueprint $t) {
            $t->id();
            $t->date('date')->index();
            $t->foreignId('party_id')->nullable()->constrained();
            $t->string('category', 40);
            $t->string('description', 300);
            $t->decimal('qty', 14, 3)->nullable();
            $t->string('unit', 20)->nullable();
            $t->decimal('rate', 14, 3)->nullable();
            $t->decimal('amount', 14, 2);
            $t->decimal('transport', 14, 2)->nullable();
            $t->string('market', 300)->nullable();
            $t->string('source', 40)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
            $t->foreign('category')->references('id')->on('categories');
        });
        Schema::create('entries', function (Blueprint $t) {
            $t->id();
            $t->date('date');
            $t->string('kind', 3);
            $t->string('account', 10)->default('cash'); // cash, or direct: paid outside the cash book
            $t->string('category', 40);
            $t->foreignId('party_id')->nullable()->constrained();
            $t->string('particulars', 300);
            $t->decimal('amount', 14, 2);
            $t->string('pay_type', 20)->nullable();
            $t->decimal('qty', 14, 3)->nullable();
            $t->string('unit', 20)->nullable();
            $t->foreignId('sale_id')->nullable()->constrained();
            $t->text('note')->nullable();
            $t->string('source', 40)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
            $t->index(['account', 'date']);
            $t->foreign('category')->references('id')->on('categories');
        });
        Schema::create('production', function (Blueprint $t) {
            $t->id();
            $t->date('date')->index();
            $t->string('stage', 20);
            $t->decimal('qty', 14, 0);
            $t->string('brick_type', 60)->nullable();
            $t->foreignId('round_id')->nullable()->constrained();
            $t->foreignId('party_id')->nullable()->constrained();
            $t->string('note', 300)->nullable();
            $t->string('source', 40)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        // Purchases with the same category and unit add to a material's stock
        Schema::create('materials', function (Blueprint $t) {
            $t->id();
            $t->string('name', 80)->unique();
            $t->string('unit', 20);
            $t->string('category', 40);
            $t->decimal('low_level', 14, 3)->nullable();
            $t->foreign('category')->references('id')->on('categories');
        });
        Schema::create('material_moves', function (Blueprint $t) {
            $t->id();
            $t->date('date')->index();
            $t->foreignId('material_id')->constrained();
            $t->string('kind', 10); // used, lost, added
            $t->decimal('qty', 14, 3);
            $t->foreignId('round_id')->nullable()->constrained();
            $t->string('note', 300)->nullable();
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('sms_log', function (Blueprint $t) {
            $t->id();
            $t->foreignId('party_id')->constrained()->cascadeOnDelete();
            $t->string('phone', 30);
            $t->text('message');
            $t->boolean('sent');
            $t->foreignId('user_id')->nullable()->constrained();
            $t->timestamp('created_at')->useCurrent();
        });
        Schema::create('headcounts', function (Blueprint $t) {
            $t->id();
            $t->date('date');
            $t->string('team', 300);
            $t->unsignedInteger('headcount');
            $t->string('source', 40)->nullable();
        });
        Schema::create('day_closes', function (Blueprint $t) {
            $t->date('date')->primary();
            $t->decimal('computed', 14, 2);
            $t->decimal('counted', 14, 2);
            $t->string('note', 300)->nullable();
            $t->foreignId('closed_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('activity', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained();
            $t->string('action', 20);
            $t->string('entity', 40);
            $t->text('summary');
            $t->longText('data')->nullable();
            $t->timestamp('created_at')->useCurrent();
        });

        foreach (config('brickfield.categories') as $i => [$id, $name, $kind, $type]) {
            DB::table('categories')->insert(['id' => $id, 'name' => $name, 'kind' => $kind, 'party_type' => $type, 'sort' => $i]);
        }
        foreach (config('brickfield.materials') as [$name, $unit, $category]) {
            DB::table('materials')->insert(['name' => $name, 'unit' => $unit, 'category' => $category]);
        }
        DB::table('seasons')->insert(['name' => '2026-27', 'start_date' => '2026-09-01', 'end_date' => '2027-08-31']);
        DB::table('settings')->insert([
            ['key' => 'company', 'value' => 'M/S New Bricks'], ['key' => 'address', 'value' => ''], ['key' => 'phone', 'value' => ''],
            ['key' => 'brick_types', 'value' => implode("\n", config('brickfield.brick_types'))], ['key' => 'cash_lock', 'value' => ''], ['key' => 'sms_template', 'value' => config('brickfield.sms_template')],
        ]);
    }

    public function down(): void
    {
        foreach (['activity', 'day_closes', 'headcounts', 'sms_log', 'material_moves', 'materials', 'production', 'entries', 'bills', 'delivery_items', 'deliveries', 'sale_items', 'sales', 'parties', 'categories', 'rounds', 'seasons', 'personal_access_tokens', 'users', 'settings'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
