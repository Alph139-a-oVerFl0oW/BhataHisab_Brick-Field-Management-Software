<?php

namespace App\Http\Controllers;

use App\Support\Files;
use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Licences, certificates and other papers, in folders. */
class LibraryController extends Controller
{
    public function index(Request $r)
    {
        $in = new Input($r);
        $id = $in->id('folder');
        if ($id && ! DB::table('folders')->where('id', $id)->exists()) {
            abort(404);
        }
        $all = Khata::rows('select f.id, f.parent_id, f.name, (select count(*) from files where folder_id = f.id) + (select count(*) from folders where parent_id = f.id) as n from folders f order by f.name');
        $path = [];
        for ($at = $id; $at; $at = $f['parent_id'] ?? null) {
            $f = array_values(array_filter($all, fn ($x) => $x['id'] === $at))[0];
            array_unshift($path, ['id' => $f['id'], 'name' => $f['name']]);
        }
        $q = $in->str('q', 80);
        $files = 'select id, folder_id, name, mime, size, thumb, created_at as at from files where area = \'library\' and ';
        return [
            'path' => $path, 'tree' => $all,
            // A search looks in every folder
            'folders' => array_values(array_filter($all, fn ($f) => $q !== '' ? mb_stripos($f['name'], $q) !== false : ($f['parent_id'] ?? null) === $id)),
            'files' => $q !== '' ? Khata::rows($files.'name like ? order by name limit 300', ['%'.addcslashes($q, '%_\\').'%']) : Khata::rows($files.($id ? 'folder_id = ?' : 'folder_id is null').' order by id desc limit 1000', $id ? [$id] : []),
        ];
    }

    public function folder(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $name = Files::name($in->need('name', 'the folder name')) ?: throw new Problem('Enter :label.', ['label' => __('the folder name')]);
        return Khata::save(function () use ($in, $id, $name) {
            $parent = $id ? Khata::find('folders', $id, 'Already deleted.')->parent_id : ($in->id('parent_id') ? Khata::find('folders', $in->id('parent_id'), 'That folder was deleted.')->id : null);
            if (DB::table('folders')->where('parent_id', $parent)->where('name', $name)->when($id, fn ($q) => $q->where('id', '!=', $id))->exists()) {
                throw new Problem('A folder with this name is already here.');
            }
            $id ? DB::table('folders')->where('id', $id)->update(['name' => $name, 'updated_at' => now()]) : DB::table('folders')->insert(Khata::stamp(['name' => $name, 'parent_id' => $parent]));
            Khata::log($id ? 'changed' : 'added', 'folder', $name);
            return Khata::ok(':name saved.', ['name' => $name]);
        });
    }

    public function upload(Request $r)
    {
        if (! $r->input('document')) {
            throw new Problem('Choose a photo or a PDF of up to 2.5 MB.');
        }
        return Files::saving($r, 'library', function ($file) use ($r) {
            $in = new Input($r);
            $folder = $in->id('folder_id') ? Khata::find('folders', $in->id('folder_id'), 'That folder was deleted.')->id : null;
            DB::table('files')->where('id', $file)->update(['folder_id' => $folder]);
            $name = DB::table('files')->where('id', $file)->value('name');
            Khata::log('added', 'document', $name);
            return Khata::ok(':name saved.', ['name' => $name]);
        });
    }

    public function rename(Request $r)
    {
        $in = new Input($r);
        $name = Files::name($in->need('name', 'a name')) ?: throw new Problem('Enter :label.', ['label' => __('a name')]);
        return Khata::save(function () use ($in, $name) {
            $f = $this->file($in->id());
            DB::table('files')->where('id', $f->id)->update(['name' => $name, 'updated_at' => now()]);
            Khata::log('changed', 'document', "$f->name: $name");
            return Khata::ok(':name saved.', ['name' => $name]);
        });
    }

    private function file(?int $id): object
    {
        $f = Khata::find('files', $id, 'Already deleted.');
        return $f->area === 'library' ? $f : throw new Problem('Already deleted.');
    }

    private function chosen(Input $in): array
    {
        $ids = fn (string $k) => array_values(array_unique(array_filter(array_map('intval', $in->list($k)))));
        [$files, $folders] = [$ids('item_file'), $ids('item_folder')];
        if (! $files && ! $folders) {
            throw new Problem('Choose files or folders first.');
        }
        return [$files, $folders];
    }

    /** These folders and everything below them. */
    private function below(array $folders): array
    {
        for ($all = $next = $folders; $next; $all = [...$all, ...$next]) {
            $next = array_diff(DB::table('folders')->whereIn('parent_id', $next)->pluck('id')->all(), $all);
        }
        return array_values(array_unique($all));
    }

    public function move(Request $r)
    {
        $in = new Input($r);
        [$files, $folders] = $this->chosen($in);
        return Khata::save(function () use ($in, $files, $folders) {
            $to = $in->id('to') ? Khata::find('folders', $in->id('to'), 'That folder was deleted.')->id : null;
            if ($to && in_array($to, $this->below($folders), true)) {
                throw new Problem('A folder can’t be moved into itself.');
            }
            $names = DB::table('folders')->whereIn('id', $folders)->pluck('name')->all();
            if (DB::table('folders')->where('parent_id', $to)->whereNotIn('id', $folders)->whereIn('name', $names)->exists()) {
                throw new Problem('A folder with this name is already there.');
            }
            DB::table('files')->where('area', 'library')->whereIn('id', $files)->update(['folder_id' => $to, 'updated_at' => now()]);
            DB::table('folders')->whereIn('id', $folders)->update(['parent_id' => $to, 'updated_at' => now()]);
            Khata::log('changed', 'document', (count($files) + count($folders)).' moved');
            return Khata::ok('Moved.');
        });
    }

    public function delete(Request $r)
    {
        $in = new Input($r);
        [$files, $folders] = $this->chosen($in);
        $gone = [];
        $answer = Khata::save(function () use ($files, $folders, &$gone) {
            $all = $this->below($folders);
            $rows = DB::table('files')->where('area', 'library')->where(fn ($q) => $q->whereIn('id', $files)->orWhereIn('folder_id', $all))->get(['id', 'file', 'name']);
            $gone = $rows->pluck('file')->all();
            $names = DB::table('folders')->whereIn('id', $folders)->pluck('name');
            DB::table('files')->whereIn('id', $rows->pluck('id'))->delete();
            DB::table('folders')->whereIn('id', $folders)->delete();
            Khata::log('deleted', 'document', mb_substr($names->merge($rows->pluck('name'))->implode(', '), 0, 250));
            return Khata::ok('Deleted.');
        });
        Files::remove($gone);
        return $answer;
    }

    /** One file. Each page’s files open only for people who have that page. */
    public function open(Request $r, int $id)
    {
        $f = DB::table('files')->find($id) ?? abort(404);
        abort_unless($r->user()->opens($f->area === 'goods' ? 'goods' : 'documents'), 404);
        return Files::send($f);
    }
}
