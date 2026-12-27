<?php

namespace App\Http\Controllers;

use App\Support\Input;
use App\Support\Khata;
use App\Support\Problem;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Work to be done, once or again and again. */
class TaskController extends Controller
{
    private const REPEAT = ['daily', 'weekly', 'monthly', 'yearly'];

    /** Employees see their own tasks and those for everyone. */
    private function mine(Request $r): array
    {
        return $r->user()->role === 'employee' ? ['(t.user_id = ? or (t.user_id is null and t.person is null))', [$r->user()->id]] : ['1=1', []];
    }

    public function index(Request $r)
    {
        $today = today();
        $show = $r->query('show');
        $day = Input::isDate($r->query('day')) ? Carbon::parse($r->query('day')) : null;
        [$from, $to] = match (true) {
            (bool) $day => [$day, $day],
            $show === 'week' => [$today, $today->copy()->addDays(6 - ($today->dayOfWeek + 1) % 7)], // weeks end on Friday
            $show === 'month' => [$today, $today->copy()->endOfMonth()->startOfDay()],
            $show === 'all' => [$today, null],
            default => [$today, $today],
        };
        [$who, $p] = $this->mine($r);
        $tasks = Khata::rows("select t.id, t.text, t.date, t.repeats, t.user_id, t.person, u.name as user from tasks t left join users u on u.id = t.user_id where $who order by t.date, t.id", $p);
        $done = [];
        foreach (DB::table('task_done')->whereIn('task_id', array_column($tasks, 'id'))->where(fn ($q) => $q->where('date', '>=', $from->toDateString())->orWhereIn('task_id', array_column(array_filter($tasks, fn ($t) => ! $t['repeats']), 'id')))->get(['task_id', 'date']) as $d) {
            $done[$d->task_id][$d->date] = true;
        }
        $open = [];
        foreach ($tasks as $t) {
            if (! $t['repeats']) {
                // Late work stays on the list until it is done, except when one day is asked for
                $in = (! $to || $t['date'] <= $to->toDateString()) && (! $day || $t['date'] === $day->toDateString());
                if ($in && empty($done[$t['id']])) {
                    $open[] = $t + ['on' => $t['date']];
                }
                continue;
            }
            $on = $this->next($t, $from, $to ?? $today->copy()->addYears(2), $done[$t['id']] ?? []);
            if ($on) {
                $open[] = $t + ['on' => $on];
            }
        }
        usort($open, fn ($a, $b) => [$a['on'], $a['id']] <=> [$b['on'], $b['id']]);
        // Finished work: of the same day, or from the start of the week or month
        $start = $day ?? match ($show) {
            'week' => $today->copy()->subDays(($today->dayOfWeek + 1) % 7), 'month' => $today->copy()->startOfMonth(), 'all' => null, default => $today,
        };
        $when = $day || ! $start ? 'd.date' : 'date(d.created_at)';
        $range = $start ? " and $when >= ? and $when <= ?" : '';
        $end = $day ?? $today;
        return [
            'today' => $today->toDateString(), 'open' => $open,
            'done' => Khata::rows("select t.id, t.text, t.date, t.repeats, t.user_id, t.person, u.name as user, d.date as `on`, d.created_at as at, w.name as `by` from task_done d join tasks t on t.id = d.task_id left join users u on u.id = t.user_id left join users w on w.id = d.user_id
                where $who$range order by d.created_at desc, d.id desc limit 200", [...$p, ...($start ? [$start->toDateString(), $end->toDateString()] : [])]),
            'users' => $r->user()->role === 'employee' ? [] : DB::table('users')->where('active', true)->orderBy('name')->get(['id', 'name']),
        ];
    }

    /** The first day in the range on which this repeating task falls and is not done. */
    private function next(array $t, Carbon $from, Carbon $to, array $done): ?string
    {
        $first = Carbon::parse($t['date']);
        for ($d = $from->max($first)->copy(), $n = 0; $d <= $to && $n < 800; $d->addDay(), $n++) {
            if ($this->falls($t['repeats'], $first, $d) && empty($done[$d->toDateString()])) {
                return $d->toDateString();
            }
        }
        return null;
    }

    private function falls(string $repeats, Carbon $first, Carbon $d): bool
    {
        // The 31st becomes the last day in shorter months
        $day = min($first->day, $d->daysInMonth) === $d->day;
        return match ($repeats) {
            'daily' => true, 'weekly' => $first->dayOfWeek === $d->dayOfWeek, 'monthly' => $day, 'yearly' => $day && $first->month === $d->month, default => false,
        };
    }

    public function save(Request $r)
    {
        $in = new Input($r);
        $id = $in->id();
        $who = $in->str('who');
        $repeats = $in->opt('repeats', 10);
        if ($repeats && ! in_array($repeats, self::REPEAT, true)) {
            throw new Problem('Choose how often the task repeats.');
        }
        $row = ['text' => $in->need('text', 'what has to be done', 500), 'date' => $in->date(), 'repeats' => $repeats, 'user_id' => null, 'person' => null, 'updated_at' => now()];
        return Khata::save(function () use ($in, $id, $who, $row) {
            if ($who === 'other') {
                $row['person'] = $in->need('person', 'who does it');
            } elseif ($who !== '') {
                $row['user_id'] = DB::table('users')->where('active', true)->where('id', (int) $who)->value('id') ?? throw new Problem('That user was not found.');
            }
            $old = $id ? Khata::find('tasks', $id, 'Already deleted.') : null;
            $id ? DB::table('tasks')->where('id', $id)->update($row) : DB::table('tasks')->insert($row + ['created_by' => auth()->id(), 'created_at' => now()]);
            Khata::log($id ? 'changed' : 'added', 'task', mb_substr($row['text'], 0, 120), $old);
            return Khata::ok('Task saved.');
        });
    }

    public function done(Request $r)
    {
        $in = new Input($r);
        $date = $in->date();
        return Khata::save(function () use ($r, $in, $date) {
            $t = $this->own($r, $in->id());
            if ($t->repeats ? $date < $t->date || ! $this->falls($t->repeats, Carbon::parse($t->date), Carbon::parse($date)) : $date !== $t->date) {
                throw new Problem('This task was just changed. Look at the list again.');
            }
            if ($date > today()->toDateString() && $t->repeats) {
                throw new Problem('This one is not due yet.');
            }
            if ($in->str('undo') === 'yes') {
                DB::table('task_done')->where(['task_id' => $t->id, 'date' => $date])->delete();
                return Khata::ok('The task is open again.');
            }
            DB::table('task_done')->insertOrIgnore(['task_id' => $t->id, 'date' => $date, 'user_id' => auth()->id(), 'created_at' => now()]);
            Khata::log('finished', 'task', mb_substr($t->text, 0, 120));
            return Khata::ok('Well done. The task is finished.');
        });
    }

    private function own(Request $r, ?int $id): object
    {
        [$who, $p] = $this->mine($r);
        return ($id ? DB::selectOne("select t.* from tasks t where t.id = ? and $who for update", [$id, ...$p]) : null) ?? throw new Problem('Already deleted.');
    }

    public function delete(Request $r)
    {
        return Khata::save(function () use ($r) {
            $t = Khata::find('tasks', (new Input($r))->id(), 'Already deleted.');
            DB::table('tasks')->where('id', $t->id)->delete();
            Khata::log('deleted', 'task', mb_substr($t->text, 0, 120), $t);
            return Khata::ok('Deleted.');
        });
    }
}
