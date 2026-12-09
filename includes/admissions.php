<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/data/store.php';

function admission_storage_path(string $projectRoot): string
{
    $directory = site_data_directory($projectRoot);
    if (!is_dir($directory) && !mkdir($directory, 0750, true) && !is_dir($directory)) {
        throw new RuntimeException('ভর্তি আবেদন রাখার folder তৈরি করা যায়নি।');
    }
    if (!is_dir($directory) || is_link($directory)) {
        throw new RuntimeException('ভর্তি আবেদনের folder নিরাপদ নয়।');
    }

    $path = $directory . '/admissions.php';
    if (is_link($path)) {
        throw new RuntimeException('ভর্তি আবেদনের storage file নিরাপদ নয়।');
    }
    return $path;
}

function read_admission_submissions(string $projectRoot): array
{
    $path = admission_storage_path($projectRoot);
    if (!is_file($path)) {
        return [];
    }

    clearstatcache(true, $path);
    if (function_exists('opcache_invalidate')) {
        opcache_invalidate($path, true);
    }
    $submissions = require $path;
    if (!is_array($submissions) || !array_is_list($submissions)) {
        throw new RuntimeException('ভর্তি আবেদনের storage file পড়া যায়নি।');
    }
    return $submissions;
}

function mutate_admission_submissions(string $projectRoot, callable $mutator): mixed
{
    $path = admission_storage_path($projectRoot);
    $lockPath = $path . '.lock';
    if (is_link($lockPath)) {
        throw new RuntimeException('ভর্তি আবেদনের lock file নিরাপদ নয়।');
    }
    $lock = fopen($lockPath, 'c');
    if ($lock === false) {
        throw new RuntimeException('ভর্তি আবেদন সাময়িকভাবে সংরক্ষণ করা যাচ্ছে না।');
    }
    chmod($lockPath, 0600);

    try {
        if (!flock($lock, LOCK_EX)) {
            throw new RuntimeException('ভর্তি আবেদন সাময়িকভাবে সংরক্ষণ করা যাচ্ছে না।');
        }
        $submissions = read_admission_submissions($projectRoot);
        $result = $mutator($submissions);
        if ($result !== false) {
            $temporaryPath = tempnam(dirname($path), '.admissions-');
            if ($temporaryPath === false) {
                throw new RuntimeException('ভর্তি আবেদন সংরক্ষণের জন্য temporary file তৈরি করা যায়নি।');
            }
            try {
                $php = "<?php\ndeclare(strict_types=1);\n\nreturn " . var_export($submissions, true) . ";\n";
                if (file_put_contents($temporaryPath, $php, LOCK_EX) === false) {
                    throw new RuntimeException('ভর্তি আবেদন লেখা যায়নি।');
                }
                chmod($temporaryPath, 0600);
                if (!rename($temporaryPath, $path)) {
                    throw new RuntimeException('ভর্তি আবেদন সংরক্ষণ করা যায়নি।');
                }
            } finally {
                if (is_file($temporaryPath)) {
                    unlink($temporaryPath);
                }
            }
        }
        return $result;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

function save_admission_submission(string $projectRoot, array $submission): void
{
    mutate_admission_submissions($projectRoot, static function (array &$submissions) use ($submission): bool {
        if (count($submissions) >= 5000) {
            throw new RuntimeException('আবেদনের তালিকা পূর্ণ। Admin-এ পুরোনো আবেদন মুছে আবার চেষ্টা করুন।');
        }
        array_unshift($submissions, $submission);
        return true;
    });
}

function delete_admission_submission(string $projectRoot, string $id): bool
{
    return mutate_admission_submissions($projectRoot, static function (array &$submissions) use ($id): bool {
        $remaining = array_values(array_filter(
            $submissions,
            static fn (mixed $submission): bool => !is_array($submission) || ($submission['id'] ?? '') !== $id
        ));
        if (count($remaining) === count($submissions)) {
            return false;
        }
        $submissions = $remaining;
        return true;
    });
}
