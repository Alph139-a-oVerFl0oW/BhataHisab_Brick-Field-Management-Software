<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Notes the import wrote called the old khata "Excel". Only that wording changes, no figures. */
return new class extends Migration
{
    private const WORDS = [
        ['production', 'note', 'Weekly figure from Excel', 'Weekly figure from the old khata'],
        ['sales', 'note', 'From Excel. The total is the money received; the brick quantity was not recorded.', 'From the old khata. The total is the money received; the brick quantity was not recorded.'],
        ['entries', 'note', 'Paid outside the daily cash book. The Excel file gives no exact date.', 'Paid outside the daily cash book. The old khata gives no exact date.'],
        ['entries', 'particulars', 'Difference between the Excel items and the money carried forward', 'Difference between the items in the old khata and the money carried forward'],
    ];

    public function up(): void
    {
        foreach (self::WORDS as [$table, $column, $old, $new]) {
            DB::table($table)->where($column, $old)->update([$column => $new]);
        }
    }

    public function down(): void
    {
        foreach (self::WORDS as [$table, $column, $old, $new]) {
            DB::table($table)->where($column, $new)->update([$column => $old]);
        }
    }
};
