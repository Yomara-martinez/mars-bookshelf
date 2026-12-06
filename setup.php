<?php

require __DIR__ . '/db.php';

$db->exec(file_get_contents(__DIR__ . '/schema.sql'));

$db->beginTransaction();

try {
    if (q('INSERT INTO seed_marker VALUES(1) ON CONFLICT DO NOTHING RETURNING id')->fetch()) {

        $products = json_decode(
            file_get_contents(__DIR__ . '/seed.json'),
            true,
            512,
            JSON_THROW_ON_ERROR
        );

        foreach ($products as [$name, $category, $price, $stock, $description, $image_url]) {
            q(
                'INSERT INTO products
                (name, category, price, stock, description, image_url)
                VALUES (?, ?, ?, ?, ?, ?)',
                [$name, $category, $price, $stock, $description, $image_url]
            );
        }
    }

    $db->commit();

    echo "Database ready\n";

} catch (Throwable $e) {
    $db->rollBack();
    throw $e;
}