<?php

$publicSiteOrigins = array_filter(array_map(
    'trim',
    explode(',', env(
        'PUBLIC_SITE_ORIGINS',
        'http://localhost:4177,http://127.0.0.1:4177,http://localhost:5173'
    ))
));

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => $publicSiteOrigins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['Accept', 'Authorization', 'Content-Type', 'X-Requested-With'],

    'exposed_headers' => [],

    'max_age' => 600,

    'supports_credentials' => false,
];
