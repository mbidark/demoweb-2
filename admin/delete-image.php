<?php
declare(strict_types=1);

require __DIR__ . '/session.php';
require_once dirname(__DIR__) . '/data/store.php';
header('Content-Type: application/json; charset=utf-8');

function delete_image_response(int $status, array $data): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function clear_image_references(mixed &$value, string $target, int &$removed): void
{
    if (is_string($value)) {
        if ($value === $target) {
            $value = '';
            $removed++;
        }
        return;
    }
    if (!is_array($value)) {
        return;
    }
    foreach ($value as &$child) {
        clear_image_references($child, $target, $removed);
    }
    unset($child);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    delete_image_response(405, ['error' => 'শুধু POST delete অনুমোদিত।']);
}
if (empty($_SESSION['authenticated'])) {
    delete_image_response(401, ['error' => 'ছবি মুছতে admin login করুন।']);
}
$csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if (!is_string($csrf) || !isset($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $csrf)) {
    delete_image_response(403, ['error' => 'সেশন যাচাই করা যায়নি। পেজ refresh করুন।']);
}
$path = $_POST['path'] ?? '';
if (!is_string($path) || preg_match('#^images/uploads/[a-f0-9]{24}\.(?:jpg|png|webp|gif|avif)$#', $path) !== 1) {
    delete_image_response(400, ['error' => 'শুধু Admin থেকে upload করা ছবি মুছতে পারবেন।']);
}

$root = dirname(__DIR__);
$uploadDirectory = realpath(site_upload_directory($root));
$filePath = $uploadDirectory === false
    ? false
    : realpath($uploadDirectory . '/' . basename($path));
if ($uploadDirectory === false || $filePath === false
    || !str_starts_with($filePath, $uploadDirectory . DIRECTORY_SEPARATOR)
    || !is_file($filePath)) {
    delete_image_response(404, ['error' => 'ছবিটি আর পাওয়া যাচ্ছে না।']);
}

try {
    $content = load_site_content($root);
} catch (JsonException | RuntimeException $error) {
    delete_image_response(500, ['error' => 'সাইটের আলাদা কনটেন্ট ফাইলগুলো যাচাই করুন।']);
}
$removedReferences = 0;
clear_image_references($content, $path, $removedReferences);

if ($removedReferences > 0) {
    try {
        save_site_content($root, $content);
    } catch (JsonException | RuntimeException $error) {
        delete_image_response(500, ['error' => 'ছবি মুছতে পারিনি; কনটেন্ট ফাইলগুলো সংরক্ষণ ব্যর্থ হয়েছে।']);
    }
}
if (!unlink($filePath)) {
    delete_image_response(500, ['error' => 'কনটেন্ট থেকে ছবির লিংক সরানো হয়েছে, কিন্তু ফাইল মুছতে পারেনি।']);
}

delete_image_response(200, ['removedReferences' => $removedReferences]);
