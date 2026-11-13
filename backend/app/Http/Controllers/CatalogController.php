<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class CatalogController extends Controller
{
    public function branches(Request $request): JsonResponse
    {
        $filters = $request->validate($this->paginationRules());
        $branches = DB::table('branches')
            ->select('id', 'name', 'address', 'phone', 'open_hours')
            ->where('status', 'open')
            ->orderBy('name')->orderBy('id')
            ->paginate($filters['per_page'] ?? 20);

        return $this->paginated($branches);
    }

    public function menu(Request $request): JsonResponse
    {
        $filters = $request->validate($this->paginationRules() + [
            'branch_id' => ['required', 'string', 'max:50'],
            'category_id' => ['sometimes', 'string', 'max:50'],
            'search' => ['sometimes', 'string', 'max:100'],
        ]);
        $branch = $filters['branch_id'];
        abort_unless(DB::table('branches')->where('id', $branch)->where('status', 'open')->exists(), 404);

        $query = DB::table('menu_items as item')
            ->join('branch_menu_items as menu', 'menu.menu_item_id', '=', 'item.id')
            ->join('categories as category', 'category.id', '=', 'item.category_id')
            ->where('menu.branch_id', $branch)
            ->where('menu.is_available', true)
            ->where('item.is_available', true)
            ->where('category.active', true)
            ->select('item.id', 'item.name', 'item.description', 'item.image', 'item.category_id')
            ->selectRaw('COALESCE(menu.price, item.price) as price')
            ->orderBy('category.display_order')->orderBy('item.name')->orderBy('item.id');

        if (isset($filters['search'])) {
            $search = strtr($filters['search'], ['!' => '!!', '%' => '!%', '_' => '!_']);
            $query->whereRaw("item.name LIKE ? ESCAPE '!'", ['%'.$search.'%']);
        }
        if (isset($filters['category_id'])) {
            $query->where('item.category_id', $filters['category_id']);
        }

        $page = $query->paginate($filters['per_page'] ?? 20);
        $page->through(function (object $item): object {
            $item->price = (int) $item->price;

            return $item;
        });

        return $this->paginated($page);
    }

    private function paginationRules(): array
    {
        return [
            'page' => ['sometimes', 'integer', 'min:1', 'max:10000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ];
    }

    private function paginated(LengthAwarePaginator $page): JsonResponse
    {
        return response()->json([
            'data' => $page->items(),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
        ]);
    }
}
