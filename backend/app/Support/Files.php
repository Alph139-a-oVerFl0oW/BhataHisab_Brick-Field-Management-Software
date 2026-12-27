<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** Photos and PDFs people send. */
class Files
{
    /** The file is checked by its first bytes, not by its name. */
    public static function read(Request $r): ?array
    {
        $raw = $r->input('document');
        if (! is_string($raw) || $raw === '') {
            return null;
        }
        $data = strlen($raw) <= 4_400_000 ? base64_decode($raw, true) : false;
        foreach (["\xFF\xD8\xFF" => ['jpg', 'image/jpeg'], "\x89PNG" => ['png', 'image/png'], '%PDF-' => ['pdf', 'application/pdf']] as $start => [$ext, $mime]) {
            if ($data && str_starts_with($data, $start)) {
                $thumb = $r->input('document_thumb');
                return ['data' => $data, 'ext' => $ext, 'mime' => $mime, 'name' => self::name($r->input('document_name')) ?: "receipt.$ext",
                    'thumb' => is_string($thumb) && strlen($thumb) < 60000 && str_starts_with((string) base64_decode($thumb, true), "\xFF\xD8\xFF") ? $thumb : null];
            }
        }
        throw new Problem('Choose a photo or a PDF of up to 2.5 MB.');
    }

    public static function name(mixed $s): string
    {
        return mb_substr(trim(preg_replace('/[^\p{L}\p{M}\p{N} ()._-]+/u', ' ', is_string($s) ? $s : '')), 0, 150);
    }

    /** Puts the file away and returns the name it has there. */
    public static function put(array $f): string
    {
        $name = bin2hex(random_bytes(16)).'.'.$f['ext'];
        if (! Storage::disk('local')->put("documents/$name", $f['data'])) {
            throw new Problem('The document could not be stored. Try again, or save without it.');
        }
        return $name;
    }

    public static function remove(array $names): void
    {
        foreach ($names as $n) {
            Storage::disk('local')->delete("documents/$n");
        }
    }

    public static function send(object $d): array
    {
        $path = "documents/$d->file";
        if (! Storage::disk('local')->exists($path)) {
            abort(404);
        }
        return ['name' => $d->name, 'mime' => $d->mime, 'data' => base64_encode(Storage::disk('local')->get($path))];
    }

    /** Runs a save that may bring one file with it. Without a saved record, the file does not stay behind. */
    public static function saving(Request $r, string $area, callable $fn)
    {
        $f = self::read($r);
        $stored = $f ? self::put($f) : null;
        try {
            return Khata::save(fn () => $fn($f ? DB::table('files')->insertGetId(Khata::stamp(['area' => $area, 'file' => $stored, 'name' => $f['name'], 'mime' => $f['mime'], 'size' => strlen($f['data']), 'thumb' => $f['thumb']])) : null));
        } catch (\Throwable $e) {
            self::remove(array_filter([$stored]));
            throw $e;
        }
    }
}
