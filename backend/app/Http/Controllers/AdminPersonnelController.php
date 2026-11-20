<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Kreait\Firebase\Contract\Auth;
use Kreait\Firebase\Exception\Auth\UserNotFound;
use Kreait\Firebase\Exception\FirebaseException;

class AdminPersonnelController extends Controller
{
    private const ROLES = ['staff', 'kitchen', 'cashier', 'manager'];

    public function index(Request $request, string $branch): JsonResponse
    {
        RestaurantAccess::Personnel->authorize($request->attributes->get('dineflow_account'), $branch);
        $filters = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $page = DB::table('users')->join('user_branches', 'users.id', '=', 'user_branches.user_id')
            ->where('branch_id', $branch)->whereIn('role', self::ROLES)->orderBy('users.name')->orderBy('users.id')
            ->paginate(30, ['users.id', 'users.name', 'users.email', 'users.role', 'users.status'], page: $filters['page'] ?? 1);
        $assignments = DB::table('user_branches')->whereIn('user_id', $page->getCollection()->pluck('id'))
            ->orderBy('branch_id')->get(['user_id', 'branch_id'])->groupBy('user_id');
        $page->through(function (object $user) use ($assignments): object {
            $user->branch_ids = $assignments->get($user->id, collect())->pluck('branch_id')->all();

            return $user;
        });

        return $this->data($page->items(), meta: ['last_page' => $page->lastPage()]);
    }

    public function store(Request $request, string $branch): JsonResponse
    {
        RestaurantAccess::Personnel->authorize($request->attributes->get('dineflow_account'), $branch);
        $fields = $request->validate([
            'firebase_uid' => ['required', 'string', 'max:128'],
            'role' => ['required', Rule::in(self::ROLES)],
            'name' => ['required', 'string', 'max:150'],
        ]);
        try {
            $identity = app(Auth::class)->getUser($fields['firebase_uid']);
        } catch (UserNotFound) {
            abort(422, 'Firebase account not found.');
        } catch (FirebaseException) {
            abort(503, 'Firebase account lookup is unavailable.');
        }
        abort_if($identity->disabled || ! $identity->emailVerified || empty($identity->email) || mb_strlen($identity->email) > 254,
            422, 'An enabled Firebase account with a verified email is required.');
        try {
            $account = DB::transaction(function () use ($fields, $identity, $branch): object {
                $id = DB::table('users')->insertGetId($fields + [
                    'email' => $identity->email, 'status' => 'active', 'created_at' => now(), 'updated_at' => now(),
                ]);
                DB::table('user_branches')->insert(['user_id' => $id, 'branch_id' => $branch]);

                return $this->profile($id);
            }, 5);
        } catch (UniqueConstraintViolationException) {
            abort(409, 'This Firebase UID already has a Laravel account.');
        }

        return $this->data($account, 201);
    }

    public function update(Request $request, string $user): JsonResponse
    {
        abort_unless(RestaurantAccess::Personnel->allows($request->attributes->get('dineflow_account')['role']), 403);
        $fields = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'role' => ['sometimes', Rule::in(self::ROLES)],
            'status' => ['sometimes', Rule::in(['active', 'locked'])],
            'branch_ids' => ['sometimes', 'required', 'array', 'list', 'min:1', 'max:50'],
            'branch_ids.*' => ['required', 'string', 'max:50', 'distinct:strict', Rule::exists('branches', 'id')],
        ]);

        return $this->data(DB::transaction(function () use ($user, $fields): object {
            $account = DB::table('users')->where('id', $user)->whereIn('role', self::ROLES);
            abort_if((clone $account)->lockForUpdate()->first(['id']) === null, 404);
            if (isset($fields['branch_ids'])) {
                $existing = DB::table('user_branches')->where('user_id', $user);
                (clone $existing)->whereNotIn('branch_id', $fields['branch_ids'])->delete();
                foreach (array_diff($fields['branch_ids'], $existing->pluck('branch_id')->all()) as $branch) {
                    DB::table('user_branches')->insert(['user_id' => $user, 'branch_id' => $branch]);
                }
                unset($fields['branch_ids']);
            }
            $account->update($fields + ['updated_at' => now()]);

            return $this->profile($user);
        }, 5));
    }

    private function profile(int|string $id): object
    {
        $user = DB::table('users')->where('id', $id)->first(['id', 'name', 'email', 'role', 'status']);
        $user->branch_ids = DB::table('user_branches')->where('user_id', $id)->orderBy('branch_id')->pluck('branch_id');

        return $user;
    }

    private function data(object|array $data, int $status = 200, ?array $meta = null): JsonResponse
    {
        $body = ['data' => $data];
        if ($meta !== null) {
            $body['meta'] = $meta;
        }

        return response()->json($body, $status)->header('Cache-Control', 'no-store');
    }
}
