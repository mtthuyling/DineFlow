<?php

return [
    'paths' => ['api/v1/*'],
    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'OPTIONS'],
    'allowed_origins' => array_values(array_filter(array_map(
        'trim', explode(',', (string) env('DINEFLOW_WEB_ORIGINS', '')),
    ))),
    'allowed_origins_patterns' => [
        '#^https://dine-flow(-[a-z0-9-]+)?\.vercel\.app$#',
    ],
    'allowed_headers' => ['Accept', 'Authorization', 'Content-Type', 'X-DineFlow-Role', 'X-Firebase-AppCheck', 'X-Table-Session', 'Idempotency-Key'],
    'exposed_headers' => ['X-DineFlow-AppCheck'],
    'max_age' => 600,
    'supports_credentials' => false,
];
