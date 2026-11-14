<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminCatalogController extends Controller
{
    public function index(Request $request, string $resource): JsonResponse
    {
        $this->authorizeCatalog($request);
        $resource = $this->table($resource);
        $filters = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $page = DB::table($resource)->orderBy('name')->orderBy('id')->paginate(30, page: $filters['page'] ?? 1);

        return $this->data($page->items(), meta: ['last_page' => $page->lastPage()]);
    }

    public function show(Request $request, string $resource, string $id): JsonResponse
    {
        $this->authorizeCatalog($request);
        $resource = $this->table($resource);
        $row = DB::table($resource)->where('id', $id)->first();
        abort_if($row === null, 404);
        if ($resource === 'menu_items') {
            foreach (['sizes', 'toppings', 'ingredients'] as $type) {
                $row->{$type} = DB::table('menu_item_'.$type)->where('menu_item_id', $id)
                    ->orderBy('sort_order')->orderBy('id')->get();
            }
        }

        return $this->data($row);
    }

    public function save(Request $request, string $resource, ?string $id = null): JsonResponse
    {
        $this->authorizeCatalog($request);
        $resource = $this->table($resource);
        $fields = $request->validate($this->rules($resource, $id !== null));
        $created = $id === null;
        $id ??= (string) Str::ulid();
        $row = DB::transaction(function () use ($resource, $id, $fields, $created): object {
            $table = DB::table($resource);
            if (! $created) {
                abort_if((clone $table)->where('id', $id)->lockForUpdate()->first() === null, 404);
            }
            if ($resource !== 'categories') {
                $fields['updated_at'] = now();
                if ($created) {
                    $fields['created_at'] = now();
                }
            }
            if ($created) {
                $table->insert($fields + ['id' => $id]);
            } elseif ($fields !== []) {
                (clone $table)->where('id', $id)->update($fields);
            }

            return $table->where('id', $id)->first();
        }, 5);

        return $this->data($row, $created ? 201 : 200);
    }

    private function table(string $resource): string
    {
        return match ($resource) {
            'branches' => 'branches',
            'categories' => 'categories',
            'menu-items' => 'menu_items',
        };
    }

    public function branchMenu(Request $request, string $branch, string $item): JsonResponse
    {
        RestaurantAccess::RestaurantManage->authorize($request->attributes->get('dineflow_account'), $branch);
        abort_unless(DB::table('menu_items')->where('id', $item)->exists(), 404);
        $fields = $request->validate([
            'is_available' => ['required', 'boolean'],
            'price' => ['present', 'nullable', 'integer', 'min:0', 'max:100000000'],
        ]);
        $key = ['branch_id' => $branch, 'menu_item_id' => $item];
        DB::table('branch_menu_items')->upsert([$key + $fields], array_keys($key), array_keys($fields));

        return $this->data($key + ['is_available' => (bool) $fields['is_available'], 'price' => $fields['price'] === null ? null : (int) $fields['price']]);
    }

    public function branchMenuIndex(Request $request, string $branch): JsonResponse
    {
        RestaurantAccess::RestaurantManage->authorize($request->attributes->get('dineflow_account'), $branch);
        $filters = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $page = DB::table('branch_menu_items')->where('branch_id', $branch)->orderBy('menu_item_id')
            ->paginate(30, page: $filters['page'] ?? 1);

        return $this->data($page->items(), meta: ['last_page' => $page->lastPage()]);
    }

    public function saveOption(Request $request, string $item, string $type, ?string $option = null): JsonResponse
    {
        $this->authorizeCatalog($request);
        $created = $option === null;
        $required = $created ? ['required'] : ['sometimes', 'required'];
        $rules = [
            'name' => [...$required, 'string', 'max:150'],
            'sort_order' => ['sometimes', 'integer', 'between:0,32767'],
            'active' => ['sometimes', 'boolean'],
        ];
        if ($type !== 'ingredients') {
            $rules['price'] = [...$required, 'integer', 'min:0', 'max:100000000'];
        }
        $fields = $request->validate($rules);
        $row = DB::transaction(function () use ($item, $type, $option, $fields): object {
            abort_if(DB::table('menu_items')->where('id', $item)->lockForUpdate()->first(['id']) === null, 404);
            $table = DB::table('menu_item_'.$type);
            if ($option === null) {
                $option = $table->insertGetId($fields + ['menu_item_id' => $item]);
            } else {
                $existing = (clone $table)->where('id', $option)->where('menu_item_id', $item);
                abort_unless($existing->exists(), 404);
                if ($fields !== []) {
                    $existing->update($fields);
                }
            }

            return $table->where('id', $option)->first();
        }, 5);

        return $this->data($row, $created ? 201 : 200);
    }

    private function authorizeCatalog(Request $request): void
    {
        $role = $request->attributes->get('dineflow_account')['role'];
        abort_unless(RestaurantAccess::RestaurantManage->allows($role), 403);
    }

    private function rules(string $resource, bool $patch): array
    {
        $required = $patch ? ['sometimes', 'required'] : ['required'];

        return match ($resource) {
            'branches' => [
                'name' => [...$required, 'string', 'max:150'],
                'address' => [...$required, 'string', 'max:255'],
                'phone' => [...$required, 'string', 'max:20'],
                'open_hours' => [...$required, 'string', 'max:30'],
                'status' => ['sometimes', Rule::in(['open', 'closed', 'maintenance'])],
            ],
            'categories' => [
                'name' => [...$required, 'string', 'max:100'],
                'icon_name' => ['sometimes', 'nullable', 'string', 'max:50'],
                'display_order' => ['sometimes', 'integer', 'between:0,2147483647'],
                'active' => ['sometimes', 'boolean'],
            ],
            'menu_items' => [
                'name' => [...$required, 'string', 'max:200'],
                'category_id' => [...$required, 'string', 'max:50', Rule::exists('categories', 'id')],
                'price' => [...$required, 'integer', 'min:0', 'max:100000000'],
                'description' => ['sometimes', 'nullable', 'string', 'max:5000'],
                'image' => ['sometimes', 'nullable', 'url:http,https', 'max:500'],
                'is_available' => ['sometimes', 'boolean'],
                'is_best_seller' => ['sometimes', 'boolean'],
                'is_new' => ['sometimes', 'boolean'],
                'discount_percent' => ['sometimes', 'nullable', 'integer', 'between:1,100'],
            ],
        };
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
