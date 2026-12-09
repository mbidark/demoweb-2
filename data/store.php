<?php
declare(strict_types=1);

function site_content_files(): array
{
    return [
        'site' => 'site.json',
        'locations' => 'locations.json',
        'programmes' => 'programmes.json',
        'batches' => 'batches.json',
        'results' => 'results.json',
        'notices' => 'notices.json',
        'teachers' => 'teachers.json',
        'aboutSections' => 'about-sections.json',
        'homePhotos' => 'home-photos.json',
        'events' => 'events.json',
    ];
}

function site_data_directory(string $projectRoot): string
{
    $configured = getenv('PATHSHALA_DATA_DIR');
    if ($configured === false || trim($configured) === '') {
        return $projectRoot . '/data';
    }
    if ($configured[0] !== DIRECTORY_SEPARATOR) {
        throw new RuntimeException('PATHSHALA_DATA_DIR absolute path হতে হবে।');
    }
    $directory = rtrim($configured, DIRECTORY_SEPARATOR);
    if ($directory === '') {
        throw new RuntimeException('PATHSHALA_DATA_DIR filesystem root হতে পারবে না।');
    }
    return $directory;
}

function site_backup_directory(string $projectRoot): string
{
    $configured = getenv('PATHSHALA_BACKUP_DIR');
    if ($configured === false || trim($configured) === '') {
        return dirname($projectRoot) . '/.pathshala-backups';
    }
    if ($configured[0] !== DIRECTORY_SEPARATOR) {
        throw new RuntimeException('PATHSHALA_BACKUP_DIR absolute path হতে হবে।');
    }
    $directory = rtrim($configured, DIRECTORY_SEPARATOR);
    if ($directory === '') {
        throw new RuntimeException('PATHSHALA_BACKUP_DIR filesystem root হতে পারবে না।');
    }
    return $directory;
}

function site_upload_directory(string $projectRoot): string
{
    $configured = getenv('PATHSHALA_UPLOAD_DIR');
    if ($configured === false || trim($configured) === '') {
        return $projectRoot . '/images/uploads';
    }
    if ($configured[0] !== DIRECTORY_SEPARATOR) {
        throw new RuntimeException('PATHSHALA_UPLOAD_DIR absolute path হতে হবে।');
    }
    $directory = rtrim($configured, DIRECTORY_SEPARATOR);
    if ($directory === '') {
        throw new RuntimeException('PATHSHALA_UPLOAD_DIR filesystem root হতে পারবে না।');
    }
    return $directory;
}

function load_site_content(string $projectRoot): array
{
    $content = [];
    $needsPrimaryLocation = false;
    $dataDirectory = site_data_directory($projectRoot);
    foreach (site_content_files() as $section => $filename) {
        $path = $dataDirectory . '/' . $filename;
        $missingHomePhotos = $section === 'homePhotos' && !file_exists($path);
        $raw = ($section === 'locations' && !file_exists($path)) || $missingHomePhotos ? false : file_get_contents($path);
        if ($raw === false) {
            if ($missingHomePhotos) {
                $content[$section] = [];
                continue;
            }
            if ($section === 'locations' && !file_exists($path)) {
                $content[$section] = [];
                $needsPrimaryLocation = true;
                continue;
            }
            throw new RuntimeException('কনটেন্ট ফাইল পড়া যায়নি: ' . $filename);
        }

        $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        $expectedArray = $section !== 'site';
        if (!is_array($decoded) || ($expectedArray && !array_is_list($decoded)) || (!$expectedArray && array_is_list($decoded))) {
            throw new RuntimeException('কনটেন্ট ফাইলের কাঠামো সঠিক নয়: ' . $filename);
        }
        $content[$section] = $decoded;
        if ($section === 'locations' && $decoded === []) {
            $needsPrimaryLocation = true;
        }
    }

    if (!isset($content['site']['nameBn'], $content['site']['nameEn'])) {
        throw new RuntimeException('প্রতিষ্ঠানের পরিচিতি অসম্পূর্ণ।');
    }
    if ($needsPrimaryLocation) {
        $site = $content['site'];
        $payment = is_array($site['payment'] ?? null) ? $site['payment'] : [];
        $recordLocationIds = [];
        foreach (['batches', 'teachers', 'notices', 'events'] as $section) {
            foreach ($content[$section] as $record) {
                if (is_string($record['locationId'] ?? null) && $record['locationId'] !== '') {
                    $recordLocationIds[] = $record['locationId'];
                }
            }
        }
        $recordLocationIds = array_values(array_unique($recordLocationIds));
        $locationId = count($recordLocationIds) === 1
            && preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $recordLocationIds[0]) === 1
                ? $recordLocationIds[0]
                : 'main-branch';
        $content['locations'][] = [
            'id' => $locationId,
            'name' => ['bn' => 'প্রধান শাখা', 'en' => 'Main branch'],
            'area' => [
                'bn' => (string) ($site['areaBn'] ?? ''),
                'en' => (string) ($site['areaEn'] ?? ''),
            ],
            'address' => [
                'bn' => (string) ($site['addressBn'] ?? ''),
                'en' => (string) ($site['addressEn'] ?? ''),
            ],
            'phone' => (string) ($site['phone'] ?? ''),
            'whatsapp' => (string) ($site['whatsapp'] ?? ''),
            'email' => (string) ($site['email'] ?? ''),
            'facebook' => (string) ($site['facebook'] ?? ''),
            'maps' => (string) ($site['maps'] ?? ''),
            'hours' => [
                'bn' => (string) ($site['hoursBn'] ?? ''),
                'en' => (string) ($site['hoursEn'] ?? ''),
            ],
            'bkash' => (string) ($payment['bkash'] ?? ''),
            'nagad' => (string) ($payment['nagad'] ?? ''),
            'paymentInstructions' => [
                'bn' => (string) ($payment['instructionsBn'] ?? ''),
                'en' => (string) ($payment['instructionsEn'] ?? ''),
            ],
        ];
    }
    return $content;
}

function save_site_content(string $projectRoot, array $content): void
{
    $dataDirectory = site_data_directory($projectRoot);
    if (!is_dir($dataDirectory) && !mkdir($dataDirectory, 0750, true) && !is_dir($dataDirectory)) {
        throw new RuntimeException('কনটেন্ট রাখার folder তৈরি করা যায়নি।');
    }
    if (!is_dir($dataDirectory) || is_link($dataDirectory)) {
        throw new RuntimeException('কনটেন্ট folder নিরাপদ নয়।');
    }

    $backupRoot = site_backup_directory($projectRoot);
    if (!is_dir($backupRoot) && !mkdir($backupRoot, 0700, true) && !is_dir($backupRoot)) {
        throw new RuntimeException('ডেটা backup folder তৈরি করা যায়নি; কনটেন্ট পরিবর্তন করা হয়নি।');
    }
    if (!is_dir($backupRoot) || is_link($backupRoot)) {
        throw new RuntimeException('ডেটা backup folder নিরাপদ নয়; কনটেন্ট পরিবর্তন করা হয়নি।');
    }

    $snapshot = $backupRoot . '/' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(4));
    if (!mkdir($snapshot, 0700)) {
        throw new RuntimeException('ডেটা backup তৈরি করা যায়নি; কনটেন্ট পরিবর্তন করা হয়নি।');
    }

    $stagedFiles = [];
    try {
        foreach (site_content_files() as $section => $filename) {
            if (!array_key_exists($section, $content)) {
                throw new RuntimeException('কনটেন্ট section পাওয়া যায়নি: ' . $section);
            }
            $json = json_encode(
                $content[$section],
                JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR
            ) . "\n";
            $currentPath = $dataDirectory . '/' . $filename;
            $optionalMissingFile = in_array($section, ['locations', 'homePhotos'], true) && !file_exists($currentPath);
            $currentContent = $optionalMissingFile ? false : file_get_contents($currentPath);
            if ($currentContent === false && $optionalMissingFile) {
                $currentContent = "[]\n";
            }
            if ($currentContent === false || file_put_contents($snapshot . '/' . $filename, $currentContent, LOCK_EX) === false) {
                throw new RuntimeException('বর্তমান ডেটার backup হয়নি; কোনো কনটেন্ট পরিবর্তন করা হয়নি।');
            }
            chmod($snapshot . '/' . $filename, 0600);

            $temporaryPath = tempnam($dataDirectory, '.content-');
            if ($temporaryPath === false) {
                throw new RuntimeException('সাময়িক কনটেন্ট ফাইল তৈরি করা যায়নি।');
            }
            if (file_put_contents($temporaryPath, $json, LOCK_EX) === false) {
                unlink($temporaryPath);
                throw new RuntimeException('কনটেন্ট লেখা যায়নি: ' . $filename);
            }
            chmod($temporaryPath, 0644);
            $stagedFiles[] = [$temporaryPath, $currentPath];
        }

        foreach ($stagedFiles as [$temporaryPath, $destination]) {
            if (!rename($temporaryPath, $destination)) {
                throw new RuntimeException('কনটেন্ট সংরক্ষণ করা যায়নি: ' . basename($destination));
            }
        }
    } finally {
        foreach ($stagedFiles as [$temporaryPath]) {
            if (is_file($temporaryPath)) {
                unlink($temporaryPath);
            }
        }
    }
}
