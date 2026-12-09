<?php
declare(strict_types=1);

$root = __DIR__;
require_once $root . '/includes/admissions.php';

function admission_response(bool $ok, string $language, string $errorCode = ''): never
{
    http_response_code(200);
    header('Content-Type: text/html; charset=UTF-8');
    header('Cache-Control: no-store, private');
    $payload = json_encode([
        'type' => 'institute-form-result',
        'ok' => $ok,
        'language' => $language,
        'errorCode' => $errorCode,
    ], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_THROW_ON_ERROR);
    echo '<!doctype html><html lang="' . $language . '"><meta charset="utf-8"><title>Admission response</title>'
        . '<script>window.parent.postMessage(' . $payload . ', window.location.origin);</script></html>';
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    exit('Method not allowed.');
}

$language = ($_POST['language'] ?? '') === 'en' ? 'en' : 'bn';
$honeypot = $_POST['website'] ?? '';
if (!is_string($honeypot)) {
    admission_response(false, $language, 'invalid');
}
if ($honeypot !== '') {
    admission_response(true, $language);
}

session_name('pathshala_admission');
$secureCookie = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_set_cookie_params([
    'httponly' => true,
    'secure' => $secureCookie,
    'samesite' => 'Lax',
]);
session_start();
$now = time();
if (isset($_SESSION['last_admission_at']) && $now - (int) $_SESSION['last_admission_at'] < 10) {
    admission_response(false, $language, 'rate_limited');
}

$clean = static function (mixed $value, int $limit): string {
    if (!is_string($value)) {
        return '';
    }
    $cleanValue = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value);
    if ($cleanValue === null) {
        return '';
    }
    $characters = preg_split('//u', $cleanValue, -1, PREG_SPLIT_NO_EMPTY);
    return $characters === false ? '' : trim(implode('', array_slice($characters, 0, $limit)));
};
$studentName = $clean($_POST['studentName'] ?? '', 120);
$guardianName = $clean($_POST['guardianName'] ?? '', 120);
$mobile = $clean($_POST['mobile'] ?? '', 30);
$course = $clean($_POST['course'] ?? '', 120);
$message = $clean($_POST['message'] ?? '', 1200);
$locationId = $clean($_POST['locationId'] ?? '', 64);

if ($studentName === '' || $course === '' || preg_match('/^\+?[0-9][0-9 ()-]{7,29}$/', $mobile) !== 1) {
    admission_response(false, $language, 'invalid');
}

try {
    $siteContent = load_site_content($root);
    $matchedLocation = null;
    foreach ($siteContent['locations'] ?? [] as $location) {
        if (($location['id'] ?? '') === $locationId) {
            $matchedLocation = $location;
            break;
        }
    }
    if ($locationId !== '' && $matchedLocation === null) {
        admission_response(false, $language, 'invalid');
    }
    if ($matchedLocation !== null) {
        $localizedName = $matchedLocation['name'] ?? [];
        $locationName = is_array($localizedName)
            ? (string) ($localizedName[$language] ?? $localizedName['bn'] ?? '')
            : '';
    } else {
        $locationName = '';
    }

    save_admission_submission($root, [
        'id' => bin2hex(random_bytes(16)),
        'receivedAt' => gmdate(DATE_ATOM),
        'studentName' => $studentName,
        'guardianName' => $guardianName,
        'mobile' => $mobile,
        'course' => $course,
        'message' => $message,
        'language' => $language,
        'locationId' => $locationId,
        'locationName' => $locationName,
    ]);
    $_SESSION['last_admission_at'] = $now;
    admission_response(true, $language);
} catch (JsonException | RuntimeException $error) {
    error_log('Admission submission failed: ' . $error->getMessage());
    admission_response(false, $language, 'storage');
}
