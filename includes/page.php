<?php
declare(strict_types=1);

$root = dirname(__DIR__);
require_once $root . '/data/store.php';
try {
    $content = load_site_content($root);
} catch (JsonException | RuntimeException $error) {
    http_response_code(500);
    exit('Site content could not be loaded.');
}

$site = $content['site'] ?? null;
if (!is_array($site) || !isset($site['nameBn'], $site['nameEn'])) {
    http_response_code(500);
    exit('Site configuration is incomplete.');
}

$pageTitles = [
    'home' => 'শিক্ষা সহায়তা',
    'about' => 'আমাদের পরিচিতি',
    'courses' => 'কোর্সসমূহ',
    'batches' => 'ব্যাচের সময়সূচি',
    'results' => 'শিক্ষার্থীদের ফলাফল',
    'teachers' => 'আমাদের শিক্ষক',
    'events' => 'ইভেন্ট ও ছবির গ্যালারি',
    'admission' => 'ভর্তি ও যোগাযোগ',
    'notices' => 'নোটিশ বোর্ড',
    'contact' => 'যোগাযোগ',
];
$pageDescriptions = [
    'home' => $site['homeLeadBn'] ?? 'প্রতিষ্ঠানের কোর্স, ব্যাচ, নোটিশ ও যোগাযোগের তথ্য।',
    'about' => $site['aboutBn'] ?? $site['nameBn'] . ' সম্পর্কে পরিচিতি ও শিক্ষাদর্শন।',
    'courses' => $site['nameBn'] . ' — কোর্স, শ্রেণি, মেয়াদ ও ফি-এর তথ্য।',
    'batches' => $site['nameBn'] . ' — ব্যাচের দিন, সময়, শিক্ষক ও আসনের সময়সূচি।',
    'results' => $site['nameBn'] . ' — বছর ও পরীক্ষাভিত্তিক শিক্ষার্থীদের ফলাফল।',
    'teachers' => $site['nameBn'] . ' — শিক্ষক, বিষয় ও পরিচিতি।',
    'events' => $site['nameBn'] . ' — সব শাখার ইভেন্টের ছবি দেখুন এবং শাখা বা সাল অনুযায়ী ছেঁকে নিন।',
    'admission' => $site['nameBn'] . ' — ভর্তি-সংক্রান্ত তথ্য ও যোগাযোগ ফর্ম।',
    'notices' => $site['nameBn'] . ' — সাম্প্রতিক নোটিশ ও ঘোষণাসমূহ।',
    'contact' => $site['nameBn'] . ' — ঠিকানা, ফোন, সময় ও পেমেন্ট নির্দেশনা।',
];
$title = ($pageTitles[$page] ?? $pageTitles['home']) . ' — ' . $site['nameBn'];
$description = $pageDescriptions[$page] ?? $pageDescriptions['home'];
$themeColor = preg_match('/^#[0-9a-f]{6}$/i', (string) ($site['color'] ?? '')) === 1
    ? $site['color']
    : '#ef543e';
$jsonFlags = JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;
require __DIR__ . '/header.php';
require __DIR__ . '/footer.php';
