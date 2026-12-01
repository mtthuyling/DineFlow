<?php

return [
    'restaurant_host' => env('DINEFLOW_RESTAURANT_HOST'),
    'firebase_project' => env('FIREBASE_PROJECT_ID'),
    'customer_provisioning' => env('DINEFLOW_CUSTOMER_PROVISIONING', false),
    'app_check_mode' => env('DINEFLOW_APP_CHECK_MODE', 'off'),
    'app_check_app_ids' => array_values(array_filter(array_map('trim', explode(',', (string) env('DINEFLOW_APP_CHECK_APP_IDS', ''))))),
    'push_enabled' => env('DINEFLOW_PUSH_ENABLED', false),
    'payment_demo' => env('DINEFLOW_PAYMENT_DEMO', false),
    'kitchen_alert_minutes' => env('DINEFLOW_KITCHEN_ALERT_MINUTES', 20),
    'bank_bin' => env('DINEFLOW_BANK_BIN', ''),
    'bank_account' => env('DINEFLOW_BANK_ACCOUNT', ''),
    'bank_name' => env('DINEFLOW_BANK_NAME', ''),
];
