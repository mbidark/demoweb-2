<?php
declare(strict_types=1);

require __DIR__ . '/session.php';
header('Content-Type: application/json; charset=utf-8');

function upload_response(int $status, array $data): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    upload_response(405, ['error' => 'শুধু POST upload অনুমোদিত।']);
}
if (empty($_SESSION['authenticated'])) {
    upload_response(401, ['error' => 'ছবি upload করতে admin login করুন।']);
}
$csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if (!is_string($csrf) || !isset($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $csrf)) {
    upload_response(403, ['error' => 'সেশন যাচাই করা যায়নি। পেজ refresh করুন।']);
}
if (!isset($_FILES['image']) || !is_array($_FILES['image'])) {
    upload_response(400, ['error' => 'একটি ছবি বেছে নিন।']);
}

$upload = $_FILES['image'];
$temporaryUpload = $upload['tmp_name'] ?? null;
if (($upload['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK
    || !is_string($temporaryUpload)
    || !is_uploaded_file($temporaryUpload)) {
    upload_response(400, ['error' => 'ছবিটি upload হয়নি। ফাইলের আকার ও server upload limit পরীক্ষা করুন।']);
}
if (!is_int($upload['size'] ?? null) || $upload['size'] > 8 * 1024 * 1024) {
    upload_response(413, ['error' => 'ছবির আকার সর্বোচ্চ ৮ MB হতে পারে।']);
}
if (!function_exists('getimagesize') || !class_exists(finfo::class)) {
    upload_response(500, ['error' => 'এই hosting-এ PHP fileinfo/image support চালু নেই। Hosting settings থেকে fileinfo ও image upload support চালু করুন।']);
}

$imageInfo = getimagesize($temporaryUpload);
$fileInfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $fileInfo->file($temporaryUpload);
$extensions = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
    'image/gif' => 'gif',
    'image/avif' => 'avif',
];
if ($imageInfo === false || !isset($extensions[$mime])) {
    upload_response(415, ['error' => 'শুধু JPEG, PNG, WebP, GIF বা AVIF ছবি upload করা যাবে।']);
}
if ($imageInfo[0] > 12000 || $imageInfo[1] > 12000 || $imageInfo[0] * $imageInfo[1] > 40000000) {
    upload_response(413, ['error' => 'ছবির dimension খুব বড়। সর্বোচ্চ ৪০ megapixel ব্যবহার করুন।']);
}

$uploadDirectory = site_upload_directory(dirname(__DIR__));
if (!is_dir($uploadDirectory) && !mkdir($uploadDirectory, 0755, true) && !is_dir($uploadDirectory)) {
    upload_response(500, ['error' => 'ছবি রাখার folder তৈরি করা যায়নি। Hosting file permission পরীক্ষা করুন।']);
}
if (is_link($uploadDirectory)) {
    upload_response(500, ['error' => 'Upload folder নিরাপদ নয়।']);
}
$filename = bin2hex(random_bytes(12)) . '.' . $extensions[$mime];
$destination = $uploadDirectory . '/' . $filename;
if (!move_uploaded_file($upload['tmp_name'], $destination)) {
    upload_response(500, ['error' => 'ছবিটি host-এ সংরক্ষণ করা যায়নি।']);
}
chmod($destination, 0644);

upload_response(201, ['path' => 'images/uploads/' . $filename]);
