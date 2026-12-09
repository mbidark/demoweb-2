<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/data/store.php';
$projectRoot = dirname(__DIR__);
$passwordFile = site_data_directory($projectRoot) . '/admin-password.php';
$savedPasswordHash = is_file($passwordFile) ? require $passwordFile : null;
$defaultPasswordHash = '$2y$12$ghm6DxTdL9RhM2kiGr.N..8Qtww88Sy07UqpH9UBuDgwcos6vAd6u';

if ($savedPasswordHash !== null && (!is_string($savedPasswordHash) || password_get_info($savedPasswordHash)['algoName'] === 'unknown')) {
    throw new RuntimeException('Admin password hash ফাইলটি বৈধ নয়।');
}

define('ADMIN_PASSWORD_HASH', $savedPasswordHash ?? $defaultPasswordHash);
