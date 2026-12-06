<?php

$config = file_exists(__DIR__ . '/config.php')
    ? require __DIR__ . '/config.php'
    : [];

$databaseUrl = getenv('DATABASE_URL');

if ($databaseUrl) {
    $url = parse_url($databaseUrl);

    $config['dsn'] = 'pgsql:host=' . $url['host']
        . ';port=' . ($url['port'] ?? 5432)
        . ';dbname=' . ltrim($url['path'], '/')
        . ';sslmode=require';

    $config['db_user'] = rawurldecode($url['user']);
    $config['db_password'] = rawurldecode($url['pass']);
}

foreach ([
    'admin_password',
    'admin_email',
    'emailjs_service_id',
    'emailjs_template_id',
    'emailjs_public_key',
    'emailjs_private_key'
] as $key) {
    $value = getenv(strtoupper($key));

    if ($value !== false) {
        $config[$key] = $value;
    }
}

$db = new PDO(
    $config['dsn'],
    $config['db_user'],
    $config['db_password'],
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]
);

function q($sql, $args = []) {
    global $db;

    $s = $db->prepare($sql);
    $s->execute($args);

    return $s;
}