<?php

namespace App\Auth;

use Illuminate\Support\Facades\DB;

enum RestaurantAccess
{
    case TableRead;
    case TableConfigure;
    case TableService;
    case OrderReceive;
    case OrderReview;
    case Payment;
    case Kitchen;
    case RestaurantManage;
    case Personnel;
    case Revenue;

    public function allows(string $role): bool
    {
        if ($role === 'manager') {
            return ! in_array($this, [self::RestaurantManage, self::Personnel], true);
        }

        return $role === 'admin' || match ($this) {
            self::TableRead, self::TableService, self::OrderReceive, self::Payment => $role === 'staff',
            self::TableConfigure => false,
            self::Kitchen => $role === 'kitchen',
            self::OrderReview, self::RestaurantManage, self::Personnel, self::Revenue => false,
        };
    }

    public function authorizeAccount(array $account): void
    {
        abort_unless($account['status'] === 'active' && is_string($account['active_role']) && $this->allows($account['active_role']), 403);
    }

    public function authorize(array $account, string $branch): void
    {
        $this->authorizeAccount($account);
        // Chỉ role Admin đang hoạt động có quyền vượt phạm vi chi nhánh.
        abort_unless($account['active_role'] === 'admin' || in_array($branch, $account['branch_ids'], true), 403);
        abort_unless(DB::table('branches')->where('id', $branch)->exists(), 404);
    }
}
