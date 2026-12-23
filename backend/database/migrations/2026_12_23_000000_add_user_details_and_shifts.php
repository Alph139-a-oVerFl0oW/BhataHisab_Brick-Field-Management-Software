<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shifts', function (Blueprint $t) {
            $t->id();
            $t->string('name', 60)->unique();
            $t->string('start_time', 5);
            $t->string('end_time', 5);
        });
        DB::table('shifts')->insert([
            ['name' => 'Day shift', 'start_time' => '08:00', 'end_time' => '17:00'],
            ['name' => 'Night shift', 'start_time' => '20:00', 'end_time' => '05:00'],
        ]);
        Schema::table('users', function (Blueprint $t) {
            $t->string('username', 80)->change();
            $t->string('designation', 120)->nullable();
            $t->string('phone', 30)->nullable();
            $t->date('joined_on')->nullable();
            $t->foreignId('shift_id')->nullable()->constrained()->nullOnDelete();
            $t->string('weekends', 20)->default('5'); // 0 is Sunday, 5 is Friday
            $t->text('photo')->nullable();
            $t->timestamp('removed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('shift_id');
            $t->dropColumn(['designation', 'phone', 'joined_on', 'weekends', 'photo', 'removed_at']);
        });
        Schema::dropIfExists('shifts');
    }
};
