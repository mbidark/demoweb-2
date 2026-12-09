<?php
declare(strict_types=1);

$root = dirname(__DIR__);
require __DIR__ . '/session.php';
require_once $root . '/data/store.php';
require_once $root . '/includes/admissions.php';

function admin_escape(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function admin_extract_maps_url(string $value): string
{
    $decodedValue = html_entity_decode(trim($value), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    if (stripos($decodedValue, '<iframe') !== false) {
        if (preg_match('/<iframe\b[^>]*\bsrc\s*=\s*(["\'])(.*?)\1/is', $decodedValue, $match) !== 1) {
            throw new RuntimeException('Google Maps iframe থেকে src URL পড়া যায়নি। পুরো iframe code paste করুন।');
        }
        $decodedValue = $match[2];
    }
    return trim($decodedValue, " \t\n\r\0\x0B\"'");
}

function admin_normalize_maps_embed(string $value): string
{
    $value = admin_extract_maps_url($value);
    if (filter_var($value, FILTER_VALIDATE_URL) === false || !str_starts_with($value, 'https://')) {
        throw new RuntimeException('Google Maps-এর HTTPS embed URL অথবা পুরো iframe code paste করুন।');
    }

    $host = strtolower((string) parse_url($value, PHP_URL_HOST));
    $urlPath = strtolower((string) parse_url($value, PHP_URL_PATH));
    parse_str((string) parse_url($value, PHP_URL_QUERY), $query);
    if ($host !== 'www.google.com' || $urlPath !== '/maps/embed' || empty($query['pb'])) {
        throw new RuntimeException('Google Maps → Share → Embed a map থেকে iframe code বা src URL দিন।');
    }

    return $value;
}

function admin_read_content(string $projectRoot): array
{
    $content = load_site_content($projectRoot);
    unset($content['site']['appsScriptUrl']);
    return $content;
}

function admin_read_path(array $source, string $path): mixed
{
    $value = $source;
    foreach (explode('.', $path) as $key) {
        if (!is_array($value) || !array_key_exists($key, $value)) {
            return '';
        }
        $value = $value[$key];
    }
    return $value;
}

function admin_write_path(array &$target, string $path, mixed $value): void
{
    $keys = explode('.', $path);
    $cursor = &$target;
    foreach (array_slice($keys, 0, -1) as $key) {
        if (!isset($cursor[$key]) || !is_array($cursor[$key])) {
            $cursor[$key] = [];
        }
        $cursor = &$cursor[$key];
    }
    $cursor[end($keys)] = $value;
}

function admin_image_usage_count(mixed $value, string $path): int
{
    if (is_string($value)) {
        return $value === $path ? 1 : 0;
    }
    if (!is_array($value)) {
        return 0;
    }
    $count = 0;
    foreach ($value as $child) {
        $count += admin_image_usage_count($child, $path);
    }
    return $count;
}

function admin_normalize_collection(string $name, mixed $submitted, array $schemas, array $locationIds = []): array
{
    if (!is_array($submitted) || count($submitted) > 100) {
        throw new RuntimeException($name . ' তালিকার তথ্য যাচাই করুন।');
    }

    $normalized = [];
    foreach ($submitted as $item) {
        if (!is_array($item)) {
            throw new RuntimeException($name . ' তালিকার একটি item সঠিক নয়।');
        }
        $record = [];
        foreach ($schemas[$name] as $path => $field) {
            $value = $item[$path] ?? null;
            if ($field['type'] === 'localized') {
                if ($value === null && empty($field['required'])) {
                    continue;
                }
                if (!is_array($value)) {
                    throw new RuntimeException($field['label'] . ' বাংলা ও ইংরেজিতে দিন।');
                }
                $record[$path] = [];
                foreach (['bn', 'en'] as $language) {
                    $localizedValue = $value[$language] ?? '';
                    if (!is_string($localizedValue) || strlen($localizedValue) > 6000) {
                        throw new RuntimeException($field['label'] . ' তথ্যটি যাচাই করুন।');
                    }
                    $record[$path][$language] = trim($localizedValue);
                }
                if (!empty($field['required']) && ($record[$path]['bn'] === '' || $record[$path]['en'] === '')) {
                    throw new RuntimeException($field['label'] . ' বাংলা ও ইংরেজি দুই ভাষাতেই প্রয়োজন।');
                }
                if (empty($field['required']) && $record[$path]['bn'] === '' && $record[$path]['en'] === '') {
                    unset($record[$path]);
                }
            } elseif ($field['type'] === 'location') {
                $value = $value ?? '';
                if (!is_string($value) || ($value !== '' && !in_array($value, $locationIds, true))) {
                    throw new RuntimeException('শাখা সরানোর আগে তার ব্যাচ, শিক্ষক, নোটিশ ও ইভেন্ট অন্য শাখায় দিন অথবা “সব শাখায়” করুন।');
                }
                if ($value !== '') {
                    $record[$path] = $value;
                }
            } elseif ($field['type'] === 'integer' || $field['type'] === 'nullableInteger') {
                if ($field['type'] === 'nullableInteger' && ($value === null || $value === '')) {
                    $record[$path] = null;
                } else {
                    $integer = filter_var($value, FILTER_VALIDATE_INT);
                    if ($integer === false || $integer < ($field['min'] ?? 0) || $integer > ($field['max'] ?? 100000)) {
                        throw new RuntimeException($field['label'] . ' সংখ্যাটি যাচাই করুন।');
                    }
                    $record[$path] = $integer;
                }
            } else {
                $value = $value ?? '';
                if (!is_string($value) || strlen($value) > 6000) {
                    throw new RuntimeException($field['label'] . ' তথ্যটি যাচাই করুন।');
                }
                $value = trim($value);
                if (!empty($field['required']) && $value === '') {
                    throw new RuntimeException($field['label'] . ' ঘরটি পূরণ করুন।');
                }
                if ($field['type'] === 'date' && $value !== '') {
                    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
                        throw new RuntimeException('নোটিশের তারিখ YYYY-MM-DD ফরম্যাটে দিন।');
                    }
                    [$year, $month, $day] = array_map('intval', explode('-', $value));
                    if (!checkdate($month, $day, $year)) {
                        throw new RuntimeException('নোটিশের তারিখটি বৈধ নয়।');
                    }
                }
                if ($field['type'] === 'photo' && $value !== ''
                    && (preg_match('/^images\/[A-Za-z0-9._\/-]+\.(?:webp|jpe?g|png|gif|avif)$/i', $value) !== 1 || str_contains($value, '..'))) {
                    throw new RuntimeException('ছবির path images/example.webp ফরম্যাটে দিন।');
                }
                if ($field['type'] === 'photo' && $value === '') {
                    continue;
                }
                if ($name === 'locations' && $path === 'maps' && $value !== '') {
                    $value = stripos($value, '<iframe') !== false
                        ? admin_normalize_maps_embed($value)
                        : admin_extract_maps_url($value);
                }
                if ($field['type'] === 'slug' && preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $value) !== 1) {
                    throw new RuntimeException('শাখার ID শুধু ছোট ইংরেজি অক্ষর, সংখ্যা ও hyphen দিয়ে লিখুন।');
                }
                if ($field['type'] === 'email' && $value !== '' && filter_var($value, FILTER_VALIDATE_EMAIL) === false) {
                    throw new RuntimeException('শাখার ইমেইল ঠিকানাটি যাচাই করুন।');
                }
                if ($field['type'] === 'paymentNumber' && $value !== '' && preg_match('/^\d{11}$/', $value) !== 1) {
                    throw new RuntimeException('বিকাশ/নগদ নম্বর ১১ digit-এ লিখুন।');
                }
                if ($field['type'] === 'url' && $value !== ''
                    && (filter_var($value, FILTER_VALIDATE_URL) === false || !str_starts_with($value, 'https://'))) {
                    throw new RuntimeException('শাখার লিংক HTTPS URL হতে হবে।');
                }
                if ($name === 'locations' && $path === 'maps' && $value !== '') {
                    $host = strtolower((string) parse_url($value, PHP_URL_HOST));
                    $urlPath = strtolower((string) parse_url($value, PHP_URL_PATH));
                    $googleMapsHost = preg_match('/^(?:(?:www|maps)\.)?google\.(?:com|[a-z]{2,3}(?:\.[a-z]{2})?)$/', $host) === 1;
                    $hasMapsPath = str_starts_with($urlPath, '/maps');
                    $isMapsLink = $host === 'maps.app.goo.gl'
                        || ($host === 'goo.gl' && $hasMapsPath)
                        || ($host === 'maps.google.com' && ($hasMapsPath || $urlPath === '/'))
                        || ($googleMapsHost && $hasMapsPath);
                    if (!$isMapsLink) {
                        throw new RuntimeException('Google Maps-এর HTTPS share link দিন, যেমন https://maps.app.goo.gl/... অথবা https://www.google.com/maps/...');
                    }
                }
                if ($name === 'locations' && $path === 'mapsEmbed' && $value !== '') {
                    $value = admin_normalize_maps_embed($value);
                }
                if ($field['type'] === 'phone' && $value !== '' && preg_match('/^\+?[0-9][0-9\s()-]{6,23}$/', $value) !== 1) {
                    throw new RuntimeException('শাখার ফোন নম্বরটি যাচাই করুন।');
                }
                if ($field['type'] === 'whatsapp' && $value !== '' && preg_match('/^[0-9]{10,15}$/', $value) !== 1) {
                    throw new RuntimeException('WhatsApp নম্বর country code-সহ, + ছাড়া ১০–১৫ digit দিন।');
                }
                $record[$path] = $value;
            }
        }
        if ($name === 'aboutSections' && !isset($record['photo']) && !isset($record['title']) && !isset($record['body'])) {
            throw new RuntimeException('পরিচিতির প্রতিটি ব্লকে অন্তত একটি ছবি বা লেখা যোগ করুন।');
        }
        $normalized[] = $record;
    }
    return $normalized;
}

function admin_csrf_valid(): bool
{
    return isset($_SESSION['csrf'], $_POST['csrf'])
        && is_string($_POST['csrf'])
        && hash_equals($_SESSION['csrf'], $_POST['csrf']);
}

function admin_redirect(): never
{
    header('Location: index.php', true, 303);
    exit;
}

function admin_save_content(string $projectRoot, array $content): void
{
    save_site_content($projectRoot, $content);
}

function admin_save_password_hash(string $path, string $hash): void
{
    $php = "<?php\ndeclare(strict_types=1);\n\nreturn " . var_export($hash, true) . ";\n";
    $temporaryPath = tempnam(dirname($path), '.password-');
    if ($temporaryPath === false) {
        throw new RuntimeException('সাময়িক password ফাইল তৈরি করা যায়নি।');
    }

    try {
        if (file_put_contents($temporaryPath, $php, LOCK_EX) === false) {
            throw new RuntimeException('নতুন password সংরক্ষণ করা যায়নি।');
        }
        chmod($temporaryPath, 0600);
        if (!rename($temporaryPath, $path)) {
            throw new RuntimeException('নতুন password ফাইল স্থাপন করা যায়নি।');
        }
    } finally {
        if (is_file($temporaryPath)) {
            unlink($temporaryPath);
        }
    }
}

if (!isset($_SESSION['csrf'])) {
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}

$message = '';
$error = '';
$listSchemas = [
    'locations' => [
        'id' => ['label' => 'শাখার স্থায়ী ID', 'type' => 'slug', 'required' => true],
        'name' => ['label' => 'শাখার নাম', 'type' => 'localized', 'required' => true],
        'area' => ['label' => 'এলাকা / শহর', 'type' => 'localized', 'required' => true],
        'address' => ['label' => 'পূর্ণ ঠিকানা', 'type' => 'localized', 'long' => true, 'required' => true],
        'phone' => ['label' => 'ফোন', 'type' => 'phone'],
        'whatsapp' => ['label' => 'WhatsApp · country code-সহ, + ছাড়া', 'type' => 'whatsapp'],
        'email' => ['label' => 'ইমেইল', 'type' => 'email'],
        'facebook' => ['label' => 'Facebook URL · HTTPS', 'type' => 'url'],
        'maps' => ['label' => 'Google Maps share URL · HTTPS', 'type' => 'url'],
        'mapsEmbed' => ['label' => 'Google Maps embed link or iframe code', 'type' => 'mapsEmbed'],
        'hours' => ['label' => 'ক্লাসের সময়', 'type' => 'localized'],
        'bkash' => ['label' => 'বিকাশ নম্বর', 'type' => 'paymentNumber'],
        'nagad' => ['label' => 'নগদ নম্বর', 'type' => 'paymentNumber'],
        'paymentInstructions' => ['label' => 'পেমেন্ট নির্দেশনা', 'type' => 'localized', 'long' => true],
    ],
    'programmes' => [
        'name' => ['label' => 'কোর্সের নাম', 'type' => 'localized', 'required' => true],
        'level' => ['label' => 'শ্রেণি / স্তর', 'type' => 'localized', 'required' => true],
        'duration' => ['label' => 'মেয়াদ', 'type' => 'localized'],
        'fee' => ['label' => 'ফি', 'type' => 'localized'],
        'details' => ['label' => 'বিস্তারিত', 'type' => 'localized', 'long' => true],
    ],
    'batches' => [
        'className' => ['label' => 'ক্লাস / ব্যাচের নাম', 'type' => 'localized', 'required' => true],
        'locationId' => ['label' => 'শাখা (খালি রাখলে সব শাখায়)', 'type' => 'location'],
        'days' => ['label' => 'ক্লাসের দিন', 'type' => 'localized', 'required' => true],
        'time' => ['label' => 'সময়', 'type' => 'localized', 'required' => true],
        'teacher' => ['label' => 'শিক্ষক', 'type' => 'localized', 'required' => true],
        'seatsLeft' => ['label' => 'খালি আসন', 'type' => 'nullableInteger', 'min' => 0, 'max' => 1000],
    ],
    'results' => [
        'year' => ['label' => 'বছর', 'type' => 'integer', 'min' => 1900, 'max' => 2100, 'required' => true],
        'exam' => ['label' => 'পরীক্ষা', 'type' => 'localized', 'required' => true],
        'name' => ['label' => 'শিক্ষার্থীর নাম', 'type' => 'localized', 'required' => true],
        'result' => ['label' => 'ফলাফল', 'type' => 'localized', 'required' => true],
        'alt' => ['label' => 'ছবির বর্ণনা', 'type' => 'localized'],
        'caption' => ['label' => 'ছবির caption', 'type' => 'localized'],
        'photo' => ['label' => 'ছবির path', 'type' => 'photo'],
    ],
    'notices' => [
        'date' => ['label' => 'তারিখ', 'type' => 'date', 'required' => true],
        'title' => ['label' => 'শিরোনাম', 'type' => 'localized', 'required' => true],
        'locationId' => ['label' => 'শাখা (খালি রাখলে সব শাখায়)', 'type' => 'location'],
        'body' => ['label' => 'বিস্তারিত', 'type' => 'localized', 'long' => true],
        'photo' => ['label' => 'নোটিশের ছবি', 'type' => 'photo'],
        'alt' => ['label' => 'ছবির বর্ণনা', 'type' => 'localized'],
        'caption' => ['label' => 'ছবির caption', 'type' => 'localized'],
    ],
    'teachers' => [
        'name' => ['label' => 'শিক্ষকের নাম', 'type' => 'localized', 'required' => true],
        'locationId' => ['label' => 'শাখা (খালি রাখলে সব শাখায়)', 'type' => 'location'],
        'subject' => ['label' => 'বিষয়', 'type' => 'localized', 'required' => true],
        'experience' => ['label' => 'অভিজ্ঞতা', 'type' => 'localized'],
        'quote' => ['label' => 'শিক্ষকের বক্তব্য', 'type' => 'localized', 'long' => true],
        'photo' => ['label' => 'ছবির path', 'type' => 'photo'],
        'alt' => ['label' => 'ছবির বর্ণনা', 'type' => 'localized'],
        'caption' => ['label' => 'ছবির caption', 'type' => 'localized'],
    ],
    'aboutSections' => [
        'title' => ['label' => 'শিরোনাম', 'type' => 'localized'],
        'body' => ['label' => 'লেখা', 'type' => 'localized', 'long' => true],
        'photo' => ['label' => 'ছবি', 'type' => 'photo'],
        'alt' => ['label' => 'ছবির বর্ণনা', 'type' => 'localized'],
        'caption' => ['label' => 'ছবির caption', 'type' => 'localized'],
    ],
    'homePhotos' => [
        'photo' => ['label' => 'ছবি', 'type' => 'photo', 'required' => true],
        'caption' => ['label' => 'ছবির caption', 'type' => 'localized'],
        'alt' => ['label' => 'ছবির বর্ণনা', 'type' => 'localized'],
    ],
    'events' => [
        'date' => ['label' => 'তারিখ', 'type' => 'date', 'required' => true],
        'title' => ['label' => 'ইভেন্টের নাম', 'type' => 'localized', 'required' => true],
        'locationId' => ['label' => 'শাখা (খালি রাখলে সব শাখায়)', 'type' => 'location'],
        'body' => ['label' => 'বিস্তারিত', 'type' => 'localized', 'long' => true],
        'photo' => ['label' => 'ইভেন্টের ছবি', 'type' => 'photo'],
        'alt' => ['label' => 'ছবির বর্ণনা', 'type' => 'localized'],
        'caption' => ['label' => 'ছবির caption', 'type' => 'localized'],
    ],
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!admin_csrf_valid()) {
        http_response_code(403);
        $error = 'সেশন যাচাই করা যায়নি। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।';
    } else {
        $action = is_string($_POST['action'] ?? null) ? $_POST['action'] : '';
        if ($action === 'login') {
            $lockedUntil = (int) ($_SESSION['locked_until'] ?? 0);
            $password = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';
            if ($lockedUntil > time()) {
                $error = 'বারবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।';
            } elseif (password_verify($password, ADMIN_PASSWORD_HASH)) {
                session_regenerate_id(true);
                $_SESSION['authenticated'] = true;
                $_SESSION['login_attempts'] = 0;
                $_SESSION['csrf'] = bin2hex(random_bytes(32));
                admin_redirect();
            } else {
                $_SESSION['login_attempts'] = (int) ($_SESSION['login_attempts'] ?? 0) + 1;
                if ($_SESSION['login_attempts'] >= 5) {
                    $_SESSION['locked_until'] = time() + 60;
                    $_SESSION['login_attempts'] = 0;
                }
                $error = 'পাসওয়ার্ডটি সঠিক নয়।';
            }
        } elseif ($action === 'logout') {
            $_SESSION = [];
            session_regenerate_id(true);
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
            admin_redirect();
        } elseif ($action === 'change_password' && !empty($_SESSION['authenticated'])) {
            try {
                $currentPassword = $_POST['current_password'] ?? '';
                $newPassword = $_POST['new_password'] ?? '';
                $confirmPassword = $_POST['confirm_password'] ?? '';
                if (!is_string($currentPassword) || !is_string($newPassword) || !is_string($confirmPassword)) {
                    throw new RuntimeException('Password field-গুলো সঠিকভাবে পূরণ করুন।');
                }
                if (!password_verify($currentPassword, ADMIN_PASSWORD_HASH)) {
                    throw new RuntimeException('বর্তমান password সঠিক নয়।');
                }
                if (strlen($newPassword) < 10 || strlen($newPassword) > 4096) {
                    throw new RuntimeException('নতুন password কমপক্ষে ১০ অক্ষরের দিন।');
                }
                if (!hash_equals($newPassword, $confirmPassword)) {
                    throw new RuntimeException('নতুন password ও নিশ্চিত password মিলছে না।');
                }

                admin_save_password_hash(site_data_directory($root) . '/admin-password.php', password_hash($newPassword, PASSWORD_DEFAULT));
                session_regenerate_id(true);
                $_SESSION['csrf'] = bin2hex(random_bytes(32));
                $message = 'Admin password পরিবর্তন হয়েছে। পরেরবার নতুন password দিয়ে প্রবেশ করুন।';
                $activeSection = 'settings';
            } catch (RuntimeException $exception) {
                $error = $exception->getMessage();
                $activeSection = 'settings';
            }
        } elseif ($action === 'delete_admission' && !empty($_SESSION['authenticated'])) {
            try {
                $admissionId = $_POST['admissionId'] ?? '';
                if (!is_string($admissionId) || preg_match('/^[a-f0-9]{32}$/', $admissionId) !== 1) {
                    throw new RuntimeException('নির্বাচিত আবেদনটি সঠিক নয়।');
                }
                if (!delete_admission_submission($root, $admissionId)) {
                    throw new RuntimeException('আবেদনটি পাওয়া যায়নি; তালিকাটি আবার দেখুন।');
                }
                $message = 'আবেদনটি মুছে ফেলা হয়েছে।';
                $activeSection = 'inbox';
            } catch (RuntimeException $exception) {
                $error = $exception->getMessage();
                $activeSection = 'inbox';
            }
        } elseif (($action === 'save') && !empty($_SESSION['authenticated'])) {
            try {
                $content = admin_read_content($root);
                $siteFields = [
                    'nameBn' => 'text',
                    'nameEn' => 'text',
                    'instituteType.bn' => 'text',
                    'instituteType.en' => 'text',
                    'homeLeadBn' => 'long',
                    'homeLeadEn' => 'long',
                    'aboutBn' => 'long',
                    'aboutEn' => 'long',
                    'imageHome' => 'image',
                    'imageHomeCaption.bn' => 'text',
                    'imageHomeCaption.en' => 'text',
                    'imageAbout' => 'image',
                    'imageAboutCaption.bn' => 'text',
                    'imageAboutCaption.en' => 'text',
                    'color' => 'text',
                    'demoMode' => 'bool',
                    'homeSections.notices' => 'bool',
                    'homeSections.events' => 'bool',
                    'homeSections.courses' => 'bool',
                    'homeSections.batches' => 'bool',
                    'homeSections.results' => 'bool',
                ];
                foreach ($siteFields as $path => $kind) {
                    $value = $_POST['site'][$path] ?? ($kind === 'bool' && str_starts_with($path, 'homeSections.') ? '1' : '');
                    if (!is_string($value)) {
                        throw new RuntimeException('প্রতিষ্ঠানের তথ্যের একটি মান সঠিক নয়।');
                    }
                    $value = trim($value);
                    if (strlen($value) > 12000) {
                        throw new RuntimeException('একটি প্রতিষ্ঠানের তথ্য নির্ধারিত সীমার চেয়ে বড়।');
                    }
                    if ($kind === 'bool') {
                        if (!in_array($value, ['0', '1'], true)) {
                            throw new RuntimeException('ডেমো মোডের মান সঠিক নয়।');
                        }
                        $value = $value === '1';
                    }
                    admin_write_path($content['site'], $path, $value);
                }

                if (preg_match('/^#[0-9a-f]{6}$/i', (string) ($content['site']['color'] ?? '')) !== 1) {
                    throw new RuntimeException('রং HEX ফরম্যাটে লিখুন, যেমন #ef543e।');
                }
                foreach (['imageHome', 'imageAbout'] as $imageField) {
                    $imagePath = $content['site'][$imageField] ?? '';
                    if ($imagePath !== '' && (preg_match('#^images/[A-Za-z0-9._/-]+\.(?:webp|jpe?g|png|gif|avif)$#i', $imagePath) !== 1 || str_contains($imagePath, '..'))) {
                        throw new RuntimeException('ছবির path images/example.webp ফরম্যাটে দিন।');
                    }
                }

                foreach (array_keys($listSchemas) as $listName) {
                    $content[$listName] = admin_normalize_collection(
                        $listName,
                        $_POST['lists'][$listName] ?? [],
                        $listSchemas,
                        array_column($content['locations'] ?? [], 'id')
                    );
                }
                $locationIds = array_column($content['locations'], 'id');
                if ($locationIds === []) {
                    throw new RuntimeException('সাইটে অন্তত একটি শাখা রাখতে হবে।');
                }
                if (count($locationIds) !== count(array_unique($locationIds))) {
                    throw new RuntimeException('প্রতিটি শাখার ID আলাদা হতে হবে।');
                }

                admin_save_content($root, $content);
                $message = 'পরিবর্তনগুলো সংরক্ষণ হয়েছে।';
            } catch (JsonException $exception) {
                $error = 'সংরক্ষিত কনটেন্ট পড়া যায়নি। JSON ফাইলটি যাচাই করুন।';
            } catch (RuntimeException $exception) {
                $error = $exception->getMessage();
            }
        } else {
            http_response_code(403);
            $error = 'এই কাজের অনুমতি নেই।';
        }
    }
}

$authenticated = !empty($_SESSION['authenticated']);
$content = null;
$admissionRecords = [];
if ($authenticated) {
    try {
        $content = admin_read_content($root);
    } catch (JsonException | RuntimeException $exception) {
        $error = $exception->getMessage();
    }
    try {
        $admissionRecords = read_admission_submissions($root);
    } catch (RuntimeException | ParseError $exception) {
        $error = 'ভর্তি আবেদনের তালিকা পড়া যায়নি। ' . $exception->getMessage();
    }
}

$siteFieldLabels = [
    'nameBn' => ['নাম · বাংলা', 'text'],
    'nameEn' => ['নাম · English', 'text'],
    'instituteType.bn' => ['প্রতিষ্ঠানের ধরন · বাংলা', 'text'],
    'instituteType.en' => ['প্রতিষ্ঠানের ধরন · English', 'text'],
    'homeLeadBn' => ['হোমপেজ পরিচিতি · বাংলা', 'long'],
    'homeLeadEn' => ['হোমপেজ পরিচিতি · English', 'long'],
    'aboutBn' => ['প্রতিষ্ঠান পরিচিতি · বাংলা', 'long'],
    'aboutEn' => ['প্রতিষ্ঠান পরিচিতি · English', 'long'],
    'imageHome' => ['হোমপেজ ছবি', 'image'],
    'imageHomeCaption.bn' => ['হোমপেজ ছবির caption · বাংলা', 'text'],
    'imageHomeCaption.en' => ['হোমপেজ ছবির caption · English', 'text'],
    'imageAbout' => ['পরিচিতি পাতার ছবি', 'image'],
    'imageAboutCaption.bn' => ['পরিচিতি ছবির caption · বাংলা', 'text'],
    'imageAboutCaption.en' => ['পরিচিতি ছবির caption · English', 'text'],
    'color' => ['Accent color · HEX', 'color'],
    'demoMode' => ['ডেমো ব্যানার', 'toggle'],
    'homeSections.notices' => ['হোমপেজে সাম্প্রতিক নোটিশ', 'toggle'],
    'homeSections.events' => ['হোমপেজে ইভেন্ট', 'toggle'],
    'homeSections.courses' => ['হোমপেজে কোর্স', 'toggle'],
    'homeSections.batches' => ['হোমপেজে ব্যাচের সময়সূচি', 'toggle'],
    'homeSections.results' => ['হোমপেজে ফলাফল', 'toggle'],
];
$adminPages = [
    ['id' => 'dashboard', 'group' => 'ওভারভিউ', 'label' => 'ড্যাশবোর্ড', 'title' => 'ড্যাশবোর্ড', 'dashboard' => true],
    ['id' => 'home', 'group' => 'কনটেন্ট', 'label' => 'হোমপেজ', 'title' => 'হোমপেজ', 'fields' => ['homeLeadBn', 'homeLeadEn', 'imageHome', 'imageHomeCaption.bn', 'imageHomeCaption.en']],
    ['id' => 'events', 'group' => 'কনটেন্ট', 'label' => 'ইভেন্ট', 'title' => 'ইভেন্ট ও আয়োজন', 'list' => 'events'],
    ['id' => 'notices', 'group' => 'কনটেন্ট', 'label' => 'নোটিশ', 'title' => 'নোটিশ বোর্ড', 'list' => 'notices'],
    ['id' => 'batches', 'group' => 'কনটেন্ট', 'label' => 'ব্যাচ', 'title' => 'ব্যাচের সময়সূচি', 'list' => 'batches'],
    ['id' => 'teachers', 'group' => 'কনটেন্ট', 'label' => 'শিক্ষক', 'title' => 'শিক্ষক পরিচিতি', 'list' => 'teachers'],
    ['id' => 'programmes', 'group' => 'কনটেন্ট', 'label' => 'কোর্স', 'title' => 'কোর্স ও প্রোগ্রাম', 'list' => 'programmes'],
    ['id' => 'results', 'group' => 'কনটেন্ট', 'label' => 'ফলাফল', 'title' => 'শিক্ষার্থীদের ফলাফল', 'list' => 'results'],
    ['id' => 'inbox', 'group' => 'ভর্তি', 'label' => 'আবেদন', 'title' => 'ভর্তি আবেদন', 'inbox' => true],
    ['id' => 'locations', 'group' => 'প্রতিষ্ঠান', 'label' => 'যোগাযোগ ও শাখা', 'title' => 'Contact তথ্য ও শাখা', 'list' => 'locations'],
    ['id' => 'about', 'group' => 'প্রতিষ্ঠান', 'label' => 'পরিচিতি', 'title' => 'পরিচিতি পাতা ও মূল ছবি', 'fields' => ['aboutBn', 'aboutEn', 'imageAbout', 'imageAboutCaption.bn', 'imageAboutCaption.en']],
    ['id' => 'media', 'group' => 'লাইব্রেরি', 'label' => 'ছবি', 'title' => 'ছবি আপলোড ও পরিচালনা', 'media' => true],
    ['id' => 'settings', 'group' => 'সেটিংস', 'label' => 'সেটিংস', 'title' => 'সাইট ও অ্যাকাউন্ট সেটিংস', 'fields' => ['nameBn', 'nameEn', 'instituteType.bn', 'instituteType.en', 'color', 'demoMode', 'homeSections.notices', 'homeSections.events', 'homeSections.courses', 'homeSections.batches', 'homeSections.results']],
];
$settingsFieldGroups = [
    'nameBn' => 'প্রতিষ্ঠানের পরিচয়',
    'color' => 'সাইটের চেহারা',
    'homeSections.notices' => 'হোমপেজে দেখানো অংশ',
];
$branchScopedSections = ['batches', 'notices', 'teachers', 'events'];
$activeSection = $_POST['activeSection'] ?? 'dashboard';
$activeSection = $activeSection === 'aboutBlocks' ? 'about' : $activeSection;
$activeSection = is_string($activeSection) && in_array($activeSection, ['identity', 'admission', 'appearance', 'security'], true)
    ? 'settings'
    : $activeSection;
$pageIds = array_column($adminPages, 'id');
$adminScriptDirectory = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/admin/index.php'));
$adminApiBase = in_array($adminScriptDirectory, ['.', '/'], true)
    ? '/'
    : '/' . trim($adminScriptDirectory, '/') . '/';
if (!is_string($activeSection) || !in_array($activeSection, $pageIds, true)) {
    $activeSection = 'settings';
}
$locationContext = $_POST['locationContext'] ?? '';
$knownLocationIds = is_array($content) ? array_column($content['locations'] ?? [], 'id') : [];
if (!is_string($locationContext) || ($locationContext !== '' && !in_array($locationContext, $knownLocationIds, true))) {
    $locationContext = '';
}
$uploadedImages = [];
$uploadDirectory = site_upload_directory($root);
if (is_dir($uploadDirectory) && !is_link($uploadDirectory)) {
    foreach (scandir($uploadDirectory) ?: [] as $filename) {
        if (preg_match('/^[a-f0-9]{24}\.(?:jpg|png|webp|gif|avif)$/', $filename) !== 1) {
            continue;
        }
        $fullPath = $uploadDirectory . '/' . $filename;
        if (!is_file($fullPath) || is_link($fullPath)) {
            continue;
        }
        $relativePath = 'images/uploads/' . $filename;
        $uploadedImages[] = [
            'path' => $relativePath,
            'filename' => $filename,
            'bytes' => filesize($fullPath) ?: 0,
            'uses' => admin_image_usage_count($content, $relativePath),
        ];
    }
}
?>
<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Admin · পাঠশালা ২১ Demo</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../css/style.css">
  <link rel="stylesheet" href="../css/admin.css">
</head>
<body class="admin-page">
  <header class="admin-header">
    <?php if ($authenticated && is_array($content)): ?>
      <button class="admin-menu-button" id="admin-menu-button" type="button" aria-label="Menu খুলুন" aria-expanded="false" aria-controls="admin-sidebar">
        <span class="admin-hamburger-icon" aria-hidden="true"><i></i><i></i><i></i></span>
      </button>
    <?php endif; ?>
    <a class="admin-brand" href="../index.php"><span>21</span><span>পাঠশালা ২১ <small>CONTENT ADMIN</small></span></a>
    <?php if ($authenticated && is_array($content)): ?>
      <div class="admin-header-actions">
        <a class="admin-back" href="../index.php" aria-label="সাইট দেখুন"><span class="admin-back-arrow" aria-hidden="true">←</span><span class="admin-back-label">সাইট দেখুন</span></a>
      </div>
    <?php else: ?>
      <a class="admin-back" href="../index.php">← সাইট দেখুন</a>
    <?php endif; ?>
  </header>
  <main class="admin-main">
    <div class="admin-heading">
      <p class="eyebrow">PATHSHALA 21 / ADMIN</p>
      <h1><?= $authenticated ? 'সাইট কন্ট্রোল সেন্টার' : 'Admin sign in' ?></h1>
      <p><?= $authenticated ? 'আপনার প্রতিষ্ঠানের অনলাইন উপস্থিতি—এক নজরে, এক জায়গায়।' : 'অ্যাডমিন অ্যাকাউন্টে প্রবেশ করুন।' ?></p>
    </div>
    <?php if ($error !== ''): ?>
      <p class="admin-alert admin-error" role="alert"><?= admin_escape($error) ?></p>
    <?php endif; ?>
    <?php if ($message !== ''): ?>
      <p class="admin-alert admin-success" role="status"><?= admin_escape($message) ?></p>
    <?php endif; ?>
    <?php if (!$authenticated): ?>
      <form class="admin-card admin-login" method="post">
        <input type="hidden" name="csrf" value="<?= admin_escape($_SESSION['csrf']) ?>">
        <input type="hidden" name="action" value="login">
        <label for="password">অ্যাডমিন পাসওয়ার্ড</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
        <button class="admin-primary" type="submit">প্রবেশ করুন</button>
      </form>
    <?php elseif (is_array($content)): ?>
      <form method="post" id="change-password-form">
        <input type="hidden" name="csrf" value="<?= admin_escape($_SESSION['csrf']) ?>">
        <input type="hidden" name="action" value="change_password">
        <input type="hidden" name="activeSection" value="settings">
        <input type="hidden" name="scrollPosition" id="password-scroll-position" value="0">
      </form>
      <form method="post" id="delete-admission-form">
        <input type="hidden" name="csrf" value="<?= admin_escape($_SESSION['csrf']) ?>">
        <input type="hidden" name="action" value="delete_admission">
        <input type="hidden" name="activeSection" value="inbox">
        <input type="hidden" name="admissionId" id="delete-admission-id">
      </form>
      <form method="post" class="admin-editor" id="admin-editor">
        <input type="hidden" name="csrf" value="<?= admin_escape($_SESSION['csrf']) ?>">
        <input type="hidden" name="action" value="save">
        <input type="hidden" name="activeSection" id="active-section" value="<?= admin_escape($activeSection) ?>">
        <input type="hidden" name="locationContext" id="location-context-value" value="<?= admin_escape($locationContext) ?>">
        <input type="hidden" name="scrollPosition" id="scroll-position" value="<?= admin_escape($_POST['scrollPosition'] ?? '0') ?>">
        <button class="admin-menu-scrim" id="admin-menu-scrim" type="button" tabindex="-1" aria-label="Menu বন্ধ করুন"></button>
        <div class="admin-workspace">
          <aside class="admin-sidebar" id="admin-sidebar">
            <div class="admin-sidebar-head"><p class="admin-sidebar-title">পাতা ও সেটিংস</p><button class="admin-sidebar-close" id="admin-sidebar-close" type="button" aria-label="Menu বন্ধ করুন">×</button></div>
            <label class="admin-nav-search"><span>Admin পাতা খুঁজুন</span><input id="admin-nav-search" type="search" autocomplete="off" placeholder="যেমন: শিক্ষক, রং"></label>
            <p class="admin-nav-empty" id="admin-nav-empty" hidden>এই নামে কোনো পাতা নেই।</p>
            <nav class="admin-page-nav" aria-label="Admin sections">
              <?php $lastAdminGroup = null; ?>
              <?php foreach ($adminPages as $adminPage): ?>
                <?php $recordCount = isset($adminPage['list']) ? count($content[$adminPage['list']] ?? []) : (!empty($adminPage['inbox']) ? count($admissionRecords) : null); ?>
                <?php if ($lastAdminGroup !== $adminPage['group']): ?>
                  <p class="admin-nav-group" data-admin-nav-group="<?= admin_escape($adminPage['group']) ?>"><?= admin_escape($adminPage['group']) ?></p>
                  <?php $lastAdminGroup = $adminPage['group']; ?>
                <?php endif; ?>
                <button class="admin-nav-item<?= $activeSection === $adminPage['id'] ? ' is-active' : '' ?>" type="button" data-admin-target="<?= admin_escape($adminPage['id']) ?>" data-admin-group="<?= admin_escape($adminPage['group']) ?>"<?= $activeSection === $adminPage['id'] ? ' aria-current="page"' : '' ?>>
                  <span><?= admin_escape($adminPage['label']) ?></span>
                  <?php if ($recordCount !== null): ?><small><?= $recordCount ?></small><?php endif; ?>
                </button>
              <?php endforeach; ?>
            </nav>
          </aside>
          <div class="admin-page-content">
            <div class="admin-toolbar">
              <div class="admin-toolbar-title"><div><p class="eyebrow" id="admin-current-eyebrow"><?= $activeSection === 'dashboard' ? 'YOUR CONTROL CENTER' : 'CONTENT EDITOR' ?></p><h2 id="admin-current-title"><?= admin_escape($adminPages[array_search($activeSection, $pageIds, true)]['title']) ?></h2></div></div>
              <div class="admin-location-context"<?= in_array($activeSection, $branchScopedSections, true) ? '' : ' hidden' ?>><label id="admin-location-context-label" for="admin-location-context">শাখা অনুযায়ী দেখুন</label><select id="admin-location-context" aria-labelledby="admin-location-context-label"><option value="">সব শাখা</option><?php foreach ($content['locations'] ?? [] as $branch): ?><option value="<?= admin_escape($branch['id'] ?? '') ?>"<?= $locationContext === ($branch['id'] ?? null) ? ' selected' : '' ?>><?= admin_escape($branch['name']['bn'] ?? $branch['id'] ?? '') ?></option><?php endforeach; ?></select></div>
              <button class="admin-primary admin-save-top" type="submit"<?= in_array($activeSection, ['dashboard', 'inbox'], true) ? ' hidden' : '' ?>>সংরক্ষণ করুন</button>
            </div>
            <?php foreach ($adminPages as $adminPage): ?>
              <?php $pageActive = $activeSection === $adminPage['id']; ?>
              <section class="admin-pane<?= $pageActive ? ' is-active' : '' ?>" data-admin-pane="<?= admin_escape($adminPage['id']) ?>"<?= $pageActive ? '' : ' hidden' ?>>
                <?php if (!empty($adminPage['dashboard'])): ?>
                  <?php
                    $dashboardStats = [
                        ['target' => 'inbox', 'label' => 'ভর্তি আবেদন', 'value' => count($admissionRecords), 'detail' => 'শিক্ষার্থীদের অনুরোধ', 'number' => '01'],
                        ['target' => 'programmes', 'label' => 'কোর্স ও প্রোগ্রাম', 'value' => count($content['programmes'] ?? []), 'detail' => 'শেখার সুযোগ', 'number' => '02'],
                        ['target' => 'events', 'label' => 'ইভেন্ট', 'value' => count($content['events'] ?? []), 'detail' => 'স্মরণীয় আয়োজন', 'number' => '03'],
                        ['target' => 'locations', 'label' => 'শাখা', 'value' => count($content['locations'] ?? []), 'detail' => 'প্রতিষ্ঠানের ঠিকানা', 'number' => '04'],
                    ];
                    $recentAdmissions = array_slice($admissionRecords, 0, 4);
                  ?>
                  <div class="admin-dashboard">
                    <section class="dashboard-welcome">
                      <div class="dashboard-welcome-copy">
                        <p class="dashboard-kicker"><span></span> আপনার ডিজিটাল ক্যাম্পাস</p>
                        <h3>স্বাগতম, <?= admin_escape($content['site']['nameBn'] ?? 'পাঠশালা ২১') ?></h3>
                        <p>সাইটের গুরুত্বপূর্ণ তথ্য, নতুন আবেদন আর দ্রুত কাজের শর্টকাট—সব এক জায়গায়।</p>
                        <a class="dashboard-visit" href="../index.php" target="_blank" rel="noopener noreferrer">লাইভ ওয়েবসাইট দেখুন <span aria-hidden="true">↗</span></a>
                      </div>
                      <div class="dashboard-welcome-mark" aria-hidden="true"><span>21</span><i></i><i></i><i></i></div>
                      <div class="dashboard-site-status">
                        <span class="dashboard-status-dot"></span>
                        <span><?= !empty($content['site']['demoMode']) ? 'ডেমো মোড চালু' : 'ওয়েবসাইট সচল' ?></span>
                        <small><?= !empty($content['site']['demoMode']) ? 'প্রকাশের আগে ডেমো ব্যানার বন্ধ করুন' : 'আপনার সাইটের public pages প্রস্তুত' ?></small>
                      </div>
                    </section>
                    <div class="dashboard-stats" aria-label="সাইটের সারসংক্ষেপ">
                      <?php foreach ($dashboardStats as $stat): ?>
                        <button class="dashboard-stat" type="button" data-dashboard-target="<?= admin_escape($stat['target']) ?>">
                          <span class="dashboard-stat-top"><span><?= admin_escape($stat['number']) ?></span><span aria-hidden="true">↗</span></span>
                          <strong><?= number_format($stat['value']) ?></strong>
                          <span class="dashboard-stat-label"><?= admin_escape($stat['label']) ?></span>
                          <small><?= admin_escape($stat['detail']) ?></small>
                        </button>
                      <?php endforeach; ?>
                    </div>
                    <div class="dashboard-lower">
                      <section class="dashboard-panel dashboard-recent">
                        <div class="dashboard-panel-heading">
                          <div><p class="eyebrow">INBOX / RECENT</p><h3>সাম্প্রতিক আবেদন</h3></div>
                          <button class="dashboard-text-action" type="button" data-dashboard-target="inbox">সব আবেদন <span aria-hidden="true">→</span></button>
                        </div>
                        <?php if ($recentAdmissions === []): ?>
                          <div class="dashboard-empty"><span aria-hidden="true">✳</span><p>নতুন আবেদন এলে এখানে দেখা যাবে।</p></div>
                        <?php else: ?>
                          <div class="dashboard-admissions">
                            <?php foreach ($recentAdmissions as $submission): ?>
                              <?php
                                if (!is_array($submission)) { continue; }
                                $receivedAt = is_string($submission['receivedAt'] ?? null) ? strtotime($submission['receivedAt']) : false;
                              ?>
                              <button class="dashboard-admission" type="button" data-dashboard-target="inbox">
                                <span class="dashboard-admission-avatar" aria-hidden="true">✦</span>
                                <span class="dashboard-admission-info"><strong><?= admin_escape($submission['studentName'] ?? 'নাম নেই') ?></strong><small><?= admin_escape($submission['course'] ?? 'কোর্স উল্লেখ নেই') ?></small></span>
                                <time><?= $receivedAt === false ? '—' : admin_escape(date('d M', $receivedAt)) ?></time>
                                <span class="dashboard-admission-arrow" aria-hidden="true">↗</span>
                              </button>
                            <?php endforeach; ?>
                          </div>
                        <?php endif; ?>
                      </section>
                      <section class="dashboard-panel dashboard-shortcuts">
                        <div class="dashboard-panel-heading">
                          <div><p class="eyebrow">QUICK ACCESS</p><h3>দ্রুত কাজ</h3></div>
                        </div>
                        <div class="dashboard-shortcut-list">
                          <button type="button" data-dashboard-target="home"><span class="dashboard-shortcut-icon">⌂</span><span><strong>হোমপেজ সাজান</strong><small>প্রধান লেখা ও ছবি</small></span><span aria-hidden="true">↗</span></button>
                          <button type="button" data-dashboard-target="notices"><span class="dashboard-shortcut-icon">✳</span><span><strong>নোটিশ প্রকাশ করুন</strong><small>জরুরি ঘোষণা যোগ করুন</small></span><span aria-hidden="true">↗</span></button>
                          <button type="button" data-dashboard-target="media"><span class="dashboard-shortcut-icon">▧</span><span><strong>ছবি পরিচালনা</strong><small>মিডিয়া লাইব্রেরি খুলুন</small></span><span aria-hidden="true">↗</span></button>
                          <button type="button" data-dashboard-target="settings"><span class="dashboard-shortcut-icon">⚙</span><span><strong>সাইট সেটিংস</strong><small>পরিচয় ও চেহারা বদলান</small></span><span aria-hidden="true">↗</span></button>
                        </div>
                      </section>
                    </div>
                    <p class="dashboard-footnote"><span>PATHSHALA 21</span><span>একটি সুন্দর শেখার জায়গা গড়ে তুলুন।</span></p>
                  </div>
                <?php elseif (isset($adminPage['fields'])): ?>
                  <div class="admin-card">
                    <div class="admin-section-heading"><div><p class="eyebrow"><?= admin_escape(strtoupper($adminPage['id'])) ?> / EDIT</p><h3><?= admin_escape($adminPage['title']) ?></h3></div></div>
                    <?php if ($adminPage['id'] === 'settings'): ?><p class="admin-help">প্রতিষ্ঠানের পরিচয়, সাইটের চেহারা এবং হোমপেজের অংশ এখানে নিয়ন্ত্রণ করুন।</p><?php endif; ?>
                    <div class="admin-fields">
                      <?php foreach ($adminPage['fields'] as $path): ?>
                        <?php
                          [$label, $kind] = $siteFieldLabels[$path];
                          $fieldId = 'field-' . str_replace('.', '-', $path);
                          $value = admin_read_path($content['site'], $path);
                          if (str_starts_with($path, 'homeSections.') && !isset($content['site']['homeSections'][substr($path, strlen('homeSections.'))])) {
                            $value = true;
                          }
                        ?>
                        <?php if ($adminPage['id'] === 'settings' && isset($settingsFieldGroups[$path])): ?><h4 class="admin-field-group-title"><?= admin_escape($settingsFieldGroups[$path]) ?></h4><?php endif; ?>
                        <?php if ($kind === 'image'): ?>
                          <div class="admin-field admin-field-wide admin-image-field"><label for="<?= admin_escape($fieldId) ?>"><?= admin_escape($label) ?></label><input id="<?= admin_escape($fieldId) ?>" name="site[<?= admin_escape($path) ?>]" type="text" data-image-path value="<?= admin_escape($value) ?>"></div>
                        <?php else: ?>
                        <div class="admin-field<?= $kind === 'long' ? ' admin-field-wide' : '' ?>">
                          <label for="<?= admin_escape($fieldId) ?>"><?= admin_escape($label) ?></label>
                          <?php if ($kind === 'long'): ?>
                            <textarea id="<?= admin_escape($fieldId) ?>" name="site[<?= admin_escape($path) ?>]" rows="4"><?= admin_escape($value) ?></textarea>
                          <?php elseif ($kind === 'toggle'): ?>
                            <select id="<?= admin_escape($fieldId) ?>" name="site[<?= admin_escape($path) ?>]"><option value="1"<?= !empty($value) ? ' selected' : '' ?>>চালু</option><option value="0"<?= empty($value) ? ' selected' : '' ?>>বন্ধ</option></select>
                          <?php else: ?>
                            <input id="<?= admin_escape($fieldId) ?>" name="site[<?= admin_escape($path) ?>]" type="<?= admin_escape($kind) ?>" value="<?= admin_escape($value) ?>">
                          <?php endif; ?>
                        </div>
                        <?php endif; ?>
                      <?php endforeach; ?>
                    </div>
                    <?php if ($adminPage['id'] === 'settings'): ?>
                      <p class="admin-help">হোমপেজ থেকে কোনো অংশ বন্ধ করলেও তার আলাদা public page থাকবে। রং পরিবর্তন করলে পুরো সাইটের accent color বদলাবে।</p>
                    <?php elseif ($adminPage['id'] === 'home'): ?>
                      <div class="admin-gallery-manager">
                        <div class="admin-list-heading">
                          <div>
                            <h4>হোমপেজের swipe photo gallery</h4>
                            <p class="admin-help">ছবি যোগ করলে হোমপেজে আঙুল বা mouse দিয়ে পাশে swipe/scroll করা যাবে। ছবির ঘরে Media Library থেকে upload করা ছবি বেছে নিন; সবশেষে সংরক্ষণ করুন।</p>
                            <p class="admin-count" data-record-count="homePhotos" aria-live="polite"><?= count($content['homePhotos'] ?? []) ?>টি ছবি</p>
                          </div>
                          <button class="admin-add-button" type="button" data-add-record="homePhotos">＋ গ্যালারিতে ছবি যোগ করুন</button>
                        </div>
                        <div class="admin-record-list" data-list-editor="homePhotos"></div>
                      </div>
                    <?php elseif ($adminPage['id'] === 'about'): ?>
                      <div class="admin-gallery-manager">
                        <div class="admin-list-heading">
                          <div>
                            <h4>পরিচিতি পাতার অতিরিক্ত ছবি ও লেখা</h4>
                            <p class="admin-help">প্রতি ছবির জন্য একটি ব্লক যোগ করুন। ছবির caption বা বাংলা/English লেখা চাইলে দিন; শুধু ছবি রাখলেও হবে। এই editor পরিচিতি পাতার সঙ্গেই আছে।</p>
                            <p class="admin-count" data-record-count="aboutSections" aria-live="polite"><?= count($content['aboutSections'] ?? []) ?>টি ব্লক</p>
                          </div>
                          <button class="admin-add-button" type="button" data-add-record="aboutSections">＋ পরিচিতিতে ছবি যোগ করুন</button>
                        </div>
                        <div class="admin-record-list" data-list-editor="aboutSections"></div>
                      </div>
                    <?php endif; ?>
                  </div>
                  <?php if ($adminPage['id'] === 'settings'): ?>
                    <div class="admin-card admin-security-card">
                      <div class="admin-section-heading"><div><p class="eyebrow">ACCOUNT / SECURITY</p><h3>অ্যাকাউন্ট নিরাপত্তা</h3></div></div>
                      <p class="admin-help">বর্তমান password যাচাই করে নতুন password দিন। অন্তত ১০ অক্ষর ব্যবহার করুন।</p>
                      <div class="admin-fields">
                        <label class="admin-field admin-field-wide" for="current-password"><span>বর্তমান password</span><input id="current-password" name="current_password" type="password" form="change-password-form" autocomplete="current-password" required></label>
                        <label class="admin-field" for="new-password"><span>নতুন password</span><input id="new-password" name="new_password" type="password" form="change-password-form" autocomplete="new-password" minlength="10" required></label>
                        <label class="admin-field" for="confirm-password"><span>নতুন password নিশ্চিত করুন</span><input id="confirm-password" name="confirm_password" type="password" form="change-password-form" autocomplete="new-password" minlength="10" required></label>
                      </div>
                      <div class="admin-save-row"><button class="admin-primary" type="submit" form="change-password-form">নতুন password সংরক্ষণ</button><span>পরবর্তী login-এ নতুন password ব্যবহার হবে।</span></div>
                    </div>
                  <?php endif; ?>
                <?php elseif (!empty($adminPage['media'])): ?>
                  <div class="admin-card">
                    <div class="admin-section-heading"><div><p class="eyebrow">MEDIA / UPLOADS</p><h3>ছবি যোগ, বদল বা মুছুন</h3></div></div>
                    <p class="admin-help">ছবি এখানে host-এর <code>images/uploads/</code> folder-এ রাখা হয়, তারপর Home/About/অন্যান্য content-এ ব্যবহার করা যায়। একসঙ্গে একাধিক JPEG, PNG, WebP, GIF বা AVIF বেছে নিন (প্রতি ছবি সর্বোচ্চ ৮ MB), preview দেখুন, অপ্রয়োজনীয় ছবি বাদ দিন, তারপর upload করুন। Upload হওয়ার পর ছবিটি নির্বাচিত content field-এ বসিয়ে Save করলে public website-এ দেখা যাবে।</p>
                    <div class="admin-media-upload">
                      <button class="admin-add-button" id="media-upload-trigger" type="button">＋ একাধিক ছবি বাছুন</button>
                      <input class="visually-hidden" id="media-upload-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple>
                      <button class="admin-primary" id="media-upload-submit" type="button" disabled>নির্বাচিত ছবি host-এ upload</button>
                      <p class="media-status" id="media-status" role="status" aria-live="polite"></p>
                    </div>
                    <div class="admin-upload-queue" id="media-upload-queue" aria-live="polite"></div>
                    <div class="admin-image-library" id="image-library">
                      <?php if (!$uploadedImages): ?><p class="admin-empty" id="media-empty">এখনো কোনো ছবি upload করা হয়নি।</p><?php endif; ?>
                      <?php foreach ($uploadedImages as $uploadedImage): ?>
                        <article class="admin-media-card" data-media-path="<?= admin_escape($uploadedImage['path']) ?>">
                          <img src="../<?= admin_escape($uploadedImage['path']) ?>" alt="<?= admin_escape($uploadedImage['filename']) ?>" loading="lazy" data-admin-image-zoom tabindex="0" role="button" aria-label="ছবিটি বড় করে দেখুন">
                          <div class="admin-media-info"><strong><?= admin_escape($uploadedImage['filename']) ?></strong><span><?= number_format($uploadedImage['bytes'] / 1024, 0) ?> KB · <?= $uploadedImage['uses'] ?>টি জায়গায় ব্যবহৃত</span></div>
                          <div class="admin-media-actions-row"><button class="admin-use-image" type="button" data-use-image="<?= admin_escape($uploadedImage['path']) ?>">ব্যবহার করুন</button><button class="admin-remove-button" type="button" data-delete-image="<?= admin_escape($uploadedImage['path']) ?>">মুছুন</button></div>
                        </article>
                      <?php endforeach; ?>
                    </div>
                  </div>
                <?php elseif (!empty($adminPage['inbox'])): ?>
                  <div class="admin-list-heading">
                    <div>
                      <p class="admin-help">Public ভর্তি form-এ পাঠানো আবেদনগুলো এখানে private ভাবে থাকবে। নতুন আবেদন আগে দেখানো হয়; শিক্ষার্থীর সঙ্গে যোগাযোগ শেষ হলে অপ্রয়োজনীয় তথ্য মুছে দিন।</p>
                      <p class="admin-count"><?= count($admissionRecords) ?>টি আবেদন</p>
                    </div>
                  </div>
                  <?php if ($admissionRecords === []): ?>
                    <p class="admin-empty">এখনো কোনো ভর্তি আবেদন আসেনি।</p>
                  <?php else: ?>
                    <div class="admin-admission-list">
                      <?php foreach (array_slice($admissionRecords, 0, 100) as $submission): ?>
                        <?php if (!is_array($submission)) { continue; } ?>
                        <?php
                          $receivedAt = is_string($submission['receivedAt'] ?? null) ? strtotime($submission['receivedAt']) : false;
                          $phoneDigits = preg_replace('/[^\d+]/', '', (string) ($submission['mobile'] ?? ''));
                        ?>
                        <article class="admin-admission-card">
                          <header class="admin-admission-header">
                            <div>
                              <h4><?= admin_escape($submission['studentName'] ?? 'নাম নেই') ?></h4>
                              <p><?= $receivedAt === false ? 'তারিখ অজানা' : admin_escape(date('d M Y, H:i', $receivedAt)) ?></p>
                            </div>
                            <div class="admin-admission-actions">
                              <a href="tel:<?= admin_escape($phoneDigits) ?>">কল করুন</a>
                              <button class="admin-remove-button" type="submit" form="delete-admission-form" data-delete-admission="<?= admin_escape($submission['id'] ?? '') ?>" data-confirm-message="এই ভর্তি আবেদনটি স্থায়ীভাবে মুছে ফেলবেন?">মুছুন</button>
                            </div>
                          </header>
                          <dl class="admin-admission-details">
                            <?php if (!empty($submission['guardianName'])): ?><div><dt>অভিভাবক</dt><dd><?= admin_escape($submission['guardianName']) ?></dd></div><?php endif; ?>
                            <div><dt>মোবাইল</dt><dd><?= admin_escape($submission['mobile'] ?? '') ?></dd></div>
                            <div><dt>কোর্স / শ্রেণি</dt><dd><?= admin_escape($submission['course'] ?? '') ?></dd></div>
                            <?php if (!empty($submission['locationName'])): ?><div><dt>শাখা</dt><dd><?= admin_escape($submission['locationName']) ?></dd></div><?php endif; ?>
                            <?php if (!empty($submission['message'])): ?><div><dt>বার্তা</dt><dd><?= nl2br(admin_escape($submission['message'])) ?></dd></div><?php endif; ?>
                          </dl>
                        </article>
                      <?php endforeach; ?>
                    </div>
                    <?php if (count($admissionRecords) > 100): ?><p class="admin-help">সর্বশেষ ১০০টি আবেদন দেখানো হচ্ছে। মোট আবেদনের সংখ্যা: <?= count($admissionRecords) ?>।</p><?php endif; ?>
                  <?php endif; ?>
                <?php else: ?>
                  <?php $listName = $adminPage['list']; ?>
                  <div class="admin-list-heading">
                    <div>
                      <?php if ($listName === 'locations'): ?>
                        <p class="admin-help">Public Contact পাতার ঠিকানা, ফোন, WhatsApp, ইমেইল, Maps, সময় ও পেমেন্ট এই শাখার তথ্য থেকে আসে। শাখা বেছে card খুলে edit করুন। Google Maps → Share → Embed a map থেকে পুরো iframe code অথবা শুধু <code>src</code> URL Maps embed field-এ paste করুন; দরকারি URL নিজে বের হবে।</p>
                      <?php elseif ($listName === 'events'): ?>
                        <p class="admin-help">ইভেন্টের ছবি এই তালিকা থেকে Events gallery-তে যাবে। শাখা বেছে দিন, অথবা খালি রাখলে সব শাখার filter-এ দেখাবে; ছবির caption ও বাংলা/English তথ্য যোগ করুন।</p>
                      <?php else: ?>
                        <p class="admin-help">তথ্য দেখতে কার্ড খুলুন। বাংলা ও English দুই ভাষায় লেখা যায়। নতুন তথ্য তালিকার শুরুতে আসবে। শাখা-ভিত্তিক তালিকায় নির্বাচিত শাখার তথ্য দেখুন; “সব শাখা” দিলে সব তথ্য দেখা যাবে।</p>
                      <?php endif; ?>
                      <p class="admin-count" data-record-count="<?= admin_escape($listName) ?>" aria-live="polite"><?= count($content[$listName] ?? []) ?>টি item</p>
                    </div>
                    <button class="admin-add-button" type="button" data-add-record="<?= admin_escape($listName) ?>">＋ নতুন যোগ করুন</button>
                  </div>
                  <?php if ($listName === 'results'): ?><div class="results-year-tabs" data-results-year-tabs role="tablist" aria-label="ফলাফলের বছর"></div><?php endif; ?>
                  <div class="admin-record-list" data-list-editor="<?= admin_escape($listName) ?>"></div>
                <?php endif; ?>
              </section>
            <?php endforeach; ?>
          </div>
        </div>
      </form>
      <form method="post" class="admin-logout">
        <input type="hidden" name="csrf" value="<?= admin_escape($_SESSION['csrf']) ?>">
        <input type="hidden" name="action" value="logout">
        <button type="submit">লগ আউট</button>
      </form>
      <script>
        window.ADMIN_CONTENT = <?= json_encode($content, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?>;
        window.ADMIN_LIST_SCHEMAS = <?= json_encode($listSchemas, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?>;
        window.ADMIN_API_BASE = <?= json_encode($adminApiBase, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES) ?>;
      </script>
      <dialog class="admin-image-lightbox" id="admin-image-lightbox" aria-label="বড় করে ছবি দেখুন">
        <button class="admin-image-lightbox-close" type="button" aria-label="ছবি বন্ধ করুন">×</button>
        <img id="admin-image-lightbox-image" alt="">
        <p id="admin-image-lightbox-caption"></p>
      </dialog>
      <dialog class="admin-confirm-dialog" id="admin-confirm-dialog" aria-labelledby="admin-confirm-title" aria-describedby="admin-confirm-description">
        <p class="eyebrow">CONFIRM ACTION</p>
        <h2 id="admin-confirm-title">ছবি মুছবেন?</h2>
        <p id="admin-confirm-description" data-confirm-message></p>
        <form method="dialog"><button class="admin-cancel-button" value="cancel">বাতিল</button><button class="admin-confirm-button" value="confirm">মুছে ফেলুন</button></form>
      </dialog>
      <script src="../js/custom-select.js" defer></script>
      <script src="../js/admin.js" defer></script>
    <?php endif; ?>
  </main>
  <div id="site-cursor" aria-hidden="true" data-input="mouse" data-state="default">
    <span class="site-cursor-ring"></span>
    <span class="site-cursor-dot"></span>
  </div>
  <script src="../js/cursor.js"></script>
</body>
</html>
