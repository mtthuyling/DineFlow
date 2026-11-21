<?php

namespace App\Http\Controllers;

use App\Auth\RestaurantAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RestaurantProfileController extends Controller
{
    public function show(): JsonResponse
    {
        $row = DB::table('restaurant_profiles')->where('id', 1)->first(['name', 'logo_url']);

        return response()->json(['data' => $row ?? ['name' => 'DineFlow', 'logo_url' => null]]);
    }

    public function update(Request $request): JsonResponse
    {
        $account = $request->attributes->get('dineflow_account');
        RestaurantAccess::RestaurantManage->authorizeAccount($account);
        $data = $request->validate(['name' => ['required', 'string', 'max:120'], 'logo_url' => ['nullable', 'url:https', 'max:500']]);
        DB::table('restaurant_profiles')->upsert([['id' => 1, 'name' => $data['name'], 'logo_url' => $data['logo_url'] ?? null,
            'updated_by' => $account['id'], 'created_at' => now(), 'updated_at' => now()]], ['id'], ['name', 'logo_url', 'updated_by', 'updated_at']);

        return $this->show();
    }
}
