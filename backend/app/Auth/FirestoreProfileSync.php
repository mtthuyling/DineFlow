<?php

namespace App\Auth;

use Google\Auth\ApplicationDefaultCredentials;
use Google\Auth\Credentials\ServiceAccountCredentials;
use GuzzleHttp\Client;
use Throwable;

class FirestoreProfileSync
{
    /**
     * Đồng bộ hồ sơ người dùng sang Cloud Firestore (users/{uid}) để Web Frontend
     * có thể đăng nhập ngay bằng tài khoản vừa tạo/cập nhật từ Admin Laravel.
     *
     * @param  array<int, string>  $roles
     */
    public static function sync(
        string $uid,
        string $name,
        string $email,
        string $role,
        string $status,
        ?string $branchId,
        array $roles = [],
    ): void {
        $projectId = config('dineflow.firebase_project');
        if (! is_string($projectId) || $projectId === '' || $uid === '') {
            return;
        }

        try {
            $scopes = ['https://www.googleapis.com/auth/datastore'];
            $raw = trim((string) (env('FIREBASE_CREDENTIALS_JSON') ?: env('FIREBASE_CREDENTIALS') ?: ''));
            if ($raw !== '' && str_starts_with($raw, '{')) {
                $decoded = json_decode($raw, true);
                $credentials = is_array($decoded)
                    ? new ServiceAccountCredentials($scopes, $decoded)
                    : ApplicationDefaultCredentials::getCredentials($scopes);
            } else {
                $credentials = ApplicationDefaultCredentials::getCredentials($scopes);
            }
            $token = $credentials->fetchAuthToken();
            $accessToken = $token['access_token'] ?? null;
            if (! is_string($accessToken) || $accessToken === '') {
                return;
            }

            $uniqueRoles = array_values(array_unique(array_filter([$role, ...$roles])));
            $fields = [
                'name' => ['stringValue' => $name],
                'email' => ['stringValue' => $email],
                'role' => ['stringValue' => $role],
                'status' => ['stringValue' => $status],
                'roles' => [
                    'arrayValue' => [
                        'values' => array_map(
                            fn (string $r): array => ['stringValue' => $r],
                            $uniqueRoles,
                        ),
                    ],
                ],
            ];

            $maskParams = ['name', 'email', 'role', 'status', 'roles'];
            if (is_string($branchId) && $branchId !== '') {
                $fields['branchId'] = ['stringValue' => $branchId];
                $maskParams[] = 'branchId';
            }

            $query = implode('&', array_map(
                fn (string $field): string => 'updateMask.fieldPaths='.rawurlencode($field),
                $maskParams,
            ));

            $url = sprintf(
                'https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents/users/%s?%s',
                rawurlencode($projectId),
                rawurlencode($uid),
                $query,
            );

            (new Client(['timeout' => 5]))->patch($url, [
                'headers' => [
                    'Authorization' => 'Bearer '.$accessToken,
                    'Content-Type' => 'application/json',
                ],
                'json' => ['fields' => $fields],
            ]);
        } catch (Throwable) {
            // Không làm gián đoạn giao dịch Laravel nếu môi trường test không có ADC.
        }
    }
}
