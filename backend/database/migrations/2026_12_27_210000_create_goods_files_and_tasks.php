<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('folders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('parent_id')->nullable()->constrained('folders')->cascadeOnDelete();
            $t->string('name', 120);
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        // "area" says which page a file belongs to: library or goods. The files are in storage/app/private/documents
        Schema::create('files', function (Blueprint $t) {
            $t->id();
            $t->string('area', 10);
            $t->foreignId('folder_id')->nullable()->constrained('folders')->cascadeOnDelete();
            $t->string('file', 80);
            $t->string('name', 160);
            $t->string('mime', 40);
            $t->unsignedInteger('size');
            $t->text('thumb')->nullable(); // a very small picture for the lists
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('goods', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120)->unique();
            $t->string('category', 80)->nullable();
            $t->string('vendor', 120)->nullable();
            $t->date('warranty_until')->nullable();
            $t->foreignId('file_id')->nullable()->constrained('files')->nullOnDelete();
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        // added, issued, returned, damaged or lost. The last three name the issue they came back from, if any
        Schema::create('goods_moves', function (Blueprint $t) {
            $t->id();
            $t->foreignId('goods_id')->constrained('goods')->cascadeOnDelete();
            $t->foreignId('issue_id')->nullable()->constrained('goods_moves')->cascadeOnDelete();
            $t->date('date')->index();
            $t->string('kind', 10);
            $t->decimal('qty', 14, 2);
            $t->decimal('price', 14, 2)->nullable();
            $t->string('person', 120)->nullable();
            $t->string('place', 160)->nullable();
            $t->string('note', 300)->nullable();
            $t->foreignId('file_id')->nullable()->constrained('files')->nullOnDelete();
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('tasks', function (Blueprint $t) {
            $t->id();
            $t->string('text', 500);
            $t->date('date')->index();
            $t->string('repeats', 10)->nullable(); // daily, weekly, monthly or yearly
            $t->foreignId('user_id')->nullable()->constrained('users'); // empty: for everyone
            $t->string('person', 120)->nullable(); // someone without an account
            $t->foreignId('created_by')->nullable()->constrained('users');
            $t->timestamps();
        });
        Schema::create('task_done', function (Blueprint $t) {
            $t->id();
            $t->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
            $t->date('date');
            $t->foreignId('user_id')->nullable()->constrained('users');
            $t->timestamp('created_at')->nullable();
            $t->unique(['task_id', 'date']);
        });
    }

    public function down(): void
    {
        foreach (['task_done', 'tasks', 'goods_moves', 'goods', 'files', 'folders'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
