<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MenuAvailabilityController extends Controller
{
    public function index(Request $request, string $branch): JsonResponse
    {
        RestaurantAccess::Kitchen->authorize($request->attributes->get('dineflow_account'), $branch);
        $filters = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1', 'max:10000'],
            'search' => ['sometimes', 'string', 'max:100'],
        ]);
        $query = DB::table('branch_menu_items as menu')
            ->join('menu_items as item', 'item.id', '=', 'menu.menu_item_id')
            ->join('categories as category', 'category.id', '=', 'item.category_id')
            ->where('menu.branch_id', $branch)
            ->select('item.id', 'item.name', 'menu.is_available', 'item.is_available as globally_available', 'category.active as category_active');
        if (isset($filters['search'])) {
            $search = strtr($filters['search'], ['!' => '!!', '%' => '!%', '_' => '!_']);
            $query->whereRaw("item.name LIKE ? ESCAPE '!'", ['%'.$search.'%']);
        }
        $page = $query->orderBy('item.name')->orderBy('item.id')->paginate(30);
        $page->through(fn (object $row): array => [
            'id' => $row->id, 'name' => $row->name,
            'is_available' => (bool) $row->is_available,
            'can_sell' => (bool) $row->globally_available && (bool) $row->category_active,
        ]);

        return response()->json(['data' => $page->items(), 'meta' => ['last_page' => $page->lastPage()]])->header('Cache-Control', 'no-store');
    }

    public function update(Request $request, string $branch, string $item): JsonResponse
    {
        RestaurantAccess::Kitchen->authorize($request->attributes->get('dineflow_account'), $branch);
        $request->validate(['is_available' => ['required', 'boolean']]);
        $available = $request->boolean('is_available');
        DB::transaction(function () use ($branch, $item, $available): void {
            $query = DB::table('branch_menu_items')->where('branch_id', $branch)->where('menu_item_id', $item);
            abort_if((clone $query)->lockForUpdate()->first() === null, 404);
            $query->update(['is_available' => $available]);
        });

        return response()->json(['data' => ['id' => $item, 'is_available' => $available]]);
    }
}
