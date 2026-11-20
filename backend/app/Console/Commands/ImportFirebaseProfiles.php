<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use JsonException;

class ImportFirebaseProfiles extends Command
{
    protected $signature = 'dineflow:import-firebase-profiles {file : JSON chứa hồ sơ theo UID} {--apply : Ghi tài khoản mới}';

    protected $description = 'Rà soát và nhập hồ sơ Firebase legacy vào DineFlow';

    public function handle(): int
    {
        $file = $this->argument('file');
        if (! is_file($file) || ! is_readable($file)) {
            $this->error('Không thể đọc tệp hồ sơ.');

            return self::FAILURE;
        }

        try {
            $records = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            $this->error('Tệp hồ sơ phải là JSON hợp lệ.');

            return self::FAILURE;
        }

        $validator = Validator::make(['profiles' => $records], [
            'profiles' => ['required', 'array', 'list', 'min:1'],
            'profiles.*' => ['required', 'array:uid,name,email,role,status,branchId'],
            'profiles.*.uid' => ['required', 'string', 'max:128', 'distinct:strict'],
            'profiles.*.name' => ['required', 'string', 'max:150'],
            'profiles.*.email' => ['required', 'email', 'max:254'],
            'profiles.*.role' => ['required', Rule::in(['customer', 'staff', 'cashier', 'kitchen', 'manager', 'admin'])],
            'profiles.*.status' => ['required', Rule::in(['active', 'locked'])],
            'profiles.*.branchId' => ['nullable', 'string', 'max:50', Rule::exists('branches', 'id')],
        ]);

        $validator->after(function ($validator) use ($records): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            foreach ($records as $index => $record) {
                if ($record['uid'] !== trim($record['uid'])) {
                    $validator->errors()->add("profiles.$index.uid", 'UID chứa khoảng trắng ở đầu hoặc cuối.');
                }
                if (! in_array($record['role'], ['customer', 'admin'], true) &&
                    empty($record['branchId'])) {
                    $validator->errors()->add("profiles.$index.branchId", 'Vai trò vận hành cần chi nhánh.');
                }
                if ($record['role'] === 'admin' && ! empty($record['branchId'])) {
                    $validator->errors()->add("profiles.$index.branchId", 'Cần duyệt riêng admin legacy có branchId.');
                }
            }
        });

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        $existing = DB::table('users')->whereIn('firebase_uid', array_column($records, 'uid'))->count();
        if ($existing > 0) {
            $this->error("Có $existing UID đã được ánh xạ. Đối chiếu các hồ sơ trùng trước khi nhập.");

            return self::FAILURE;
        }
        if (! $this->option('apply')) {
            $this->info(count($records).' hồ sơ hợp lệ. Dùng --apply sau khi đối chiếu quyền.');

            return self::SUCCESS;
        }

        DB::transaction(function () use ($records): void {
            foreach ($records as $record) {
                // Ghi tài khoản và chi nhánh trong cùng transaction, giữ nguyên quyền hiện có.
                $id = DB::table('users')->insertGetId([
                    'firebase_uid' => $record['uid'],
                    'name' => $record['name'],
                    'email' => $record['email'],
                    'role' => $record['role'],
                    'status' => $record['status'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                if (! empty($record['branchId'])) {
                    DB::table('user_branches')->insert([
                        'user_id' => $id,
                        'branch_id' => $record['branchId'],
                    ]);
                }
            }
        });

        $this->info('Đã nhập '.count($records).' hồ sơ.');

        return self::SUCCESS;
    }
}
