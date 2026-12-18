<?php
/**
 * Feed oficial de YouTube (@academiagedeones) en PHP puro (sin Composer ni Node.js).
 * - Consulta el RSS oficial del canal de YouTube desde el servidor (sin CORS).
 * - Caché en disco de 240 s (< 5 min) y respaldo stale máximo de 60 min.
 * - Soporta `?limit=15` y `?mode=health` (solo metadatos públicos).
 */

declare(strict_types=1);

const CHANNEL_ID = 'UCcgT1OgA6BzaZC73Ols_Wig';
const MAX_VIDEOS = 15;
const CACHE_TTL_SECONDS = 240;
const MAX_STALE_SECONDS = 3600;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');
header('Pragma: no-cache');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    http_response_code(405);
    echo json_encode(['error' => 'Método no permitido']);
    exit;
}

$cacheFile = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'gedeones_youtube_feed_cache.json';

function readCache(string $file): ?array {
    if (!is_file($file)) return null;
    $raw = @file_get_contents($file);
    if ($raw === false) return null;
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : null;
}

function writeCache(string $file, array $data): void {
    @file_put_contents($file, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
}

function fetchRemoteXml(string $url): ?string {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        if ($ch !== false) {
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_TIMEOUT => 10,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_USERAGENT => 'GedeonesClubWeb/1.0',
            ]);
            $body = curl_exec($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if (is_string($body) && $status >= 200 && $status < 300) {
                return $body;
            }
        }
    }

    $ctx = stream_context_create([
        'http' => [
            'timeout' => 10,
            'user_agent' => 'GedeonesClubWeb/1.0',
        ],
    ]);
    $body = @file_get_contents($url, false, $ctx);
    return is_string($body) && $body !== '' ? $body : null;
}

function cleanVideoTitle(string $raw): string {
    $text = html_entity_decode($raw, ENT_QUOTES | ENT_XML1, 'UTF-8');
    $text = preg_replace('/#[\p{L}\p{N}_-]+/u', ' ', $text) ?? $text;
    $text = preg_replace('/\[?\ben\s+vivo\b\]?/iu', ' ', $text) ?? $text;
    $text = preg_replace('/[¡!]+/u', ' ', $text) ?? $text;
    $text = preg_replace('/\s+/u', ' ', $text) ?? $text;
    $text = trim($text);
    return $text !== '' ? $text : trim($raw);
}

function deriveCategory(string $title): string {
    $lower = mb_strtolower($title, 'UTF-8');
    $norm = strtr($lower, [
        'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ñ' => 'n',
    ]);
    if (preg_match('/\b(basquet|basket|baloncesto)\b/', $norm) === 1) {
        return 'basquet';
    }
    if (
        preg_match('/\b(futbol|liga|torneo|copa|vs\.?|arquero|arqueros)\b/', $norm) === 1 ||
        preg_match('/\bsub[\s-]*(8|9|10|11|12|13|14)\b/', $norm) === 1
    ) {
        return 'futbol';
    }
    return 'general';
}

function parseYouTubeRss(string $xmlString): array {
    $videos = [];
    $seen = [];

    if (!preg_match_all('/<entry>([\s\S]*?)<\/entry>/', $xmlString, $matches)) {
        return [];
    }

    foreach ($matches[1] as $block) {
        if (!preg_match('/<yt:videoId>([^<]+)<\/yt:videoId>/', $block, $idMatch)) {
            continue;
        }
        $id = trim($idMatch[1]);
        if ($id === '' || isset($seen[$id])) continue;

        if (preg_match('/<link[^>]+href="([^"]+)"/', $block, $linkMatch)) {
            if (strpos($linkMatch[1], '/shorts/') !== false) continue;
        }

        if (!preg_match('/<title>([\s\S]*?)<\/title>/', $block, $titleMatch)) {
            continue;
        }
        $rawTitle = trim($titleMatch[1]);
        if ($rawTitle === '') continue;

        $publishedAt = null;
        if (preg_match('/<published>([^<]+)<\/published>/', $block, $pubMatch)) {
            $publishedAt = trim($pubMatch[1]);
        }

        $views = null;
        if (preg_match('/<media:statistics[^>]+views="(\d+)"/', $block, $viewsMatch)) {
            $views = (int) $viewsMatch[1];
        }

        $title = cleanVideoTitle($rawTitle);
        $seen[$id] = true;

        $item = [
            'id' => $id,
            'title' => $title,
            'thumbnail' => "https://i.ytimg.com/vi/{$id}/maxresdefault.jpg",
            'category' => deriveCategory($title),
        ];
        if ($publishedAt !== null) $item['publishedAt'] = $publishedAt;
        if ($views !== null) $item['views'] = $views;

        $videos[] = $item;
    }

    usort($videos, static function (array $a, array $b): int {
        $ta = isset($a['publishedAt']) ? (int) strtotime((string) $a['publishedAt']) : 0;
        $tb = isset($b['publishedAt']) ? (int) strtotime((string) $b['publishedAt']) : 0;
        return $tb <=> $ta;
    });

    return array_slice($videos, 0, MAX_VIDEOS);
}

$now = time();
$cached = readCache($cacheFile);
$mode = strtolower(trim((string) ($_GET['mode'] ?? 'feed')));

if ($mode === 'health') {
    $newest = $cached['videos'][0] ?? null;
    $lastSuccessTs = isset($cached['lastSuccessTs']) ? (int) $cached['lastSuccessTs'] : 0;
    echo json_encode([
        'configured' => true,
        'source' => 'rss-php',
        'channelId' => CHANNEL_ID,
        'lastSuccessAt' => $lastSuccessTs > 0 ? gmdate('c', $lastSuccessTs) : null,
        'stale' => $cached ? ($now >= (int) ($cached['expiresAt'] ?? 0)) : false,
        'videosCount' => is_array($cached['videos'] ?? null) ? count($cached['videos']) : 0,
        'newestVideoId' => is_array($newest) ? ($newest['id'] ?? null) : null,
        'newestPublishedAt' => is_array($newest) ? ($newest['publishedAt'] ?? null) : null,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$rawLimit = (int) ($_GET['limit'] ?? MAX_VIDEOS);
$limit = ($rawLimit >= 1 && $rawLimit <= MAX_VIDEOS) ? $rawLimit : MAX_VIDEOS;

if ($cached && $now < (int) ($cached['expiresAt'] ?? 0) && is_array($cached['videos'] ?? null)) {
    echo json_encode([
        'videos' => array_slice($cached['videos'], 0, $limit),
        'channelId' => CHANNEL_ID,
        'fetchedAt' => $cached['fetchedAt'] ?? gmdate('c', $now),
        'stale' => false,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$rssUrl = 'https://www.youtube.com/feeds/videos.xml?channel_id=' . rawurlencode(CHANNEL_ID);
$xml = fetchRemoteXml($rssUrl);

if ($xml !== null) {
    $videos = parseYouTubeRss($xml);
    $fetchedAt = gmdate('c', $now);
    writeCache($cacheFile, [
        'videos' => $videos,
        'fetchedAt' => $fetchedAt,
        'lastSuccessTs' => $now,
        'expiresAt' => $now + CACHE_TTL_SECONDS,
    ]);

    echo json_encode([
        'videos' => array_slice($videos, 0, $limit),
        'channelId' => CHANNEL_ID,
        'fetchedAt' => $fetchedAt,
        'stale' => false,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Respaldo stale solo hasta 60 minutos desde el último éxito
$lastSuccessTs = isset($cached['lastSuccessTs']) ? (int) $cached['lastSuccessTs'] : 0;
if ($cached && $lastSuccessTs > 0 && ($now - $lastSuccessTs) < MAX_STALE_SECONDS && is_array($cached['videos'] ?? null)) {
    echo json_encode([
        'videos' => array_slice($cached['videos'], 0, $limit),
        'channelId' => CHANNEL_ID,
        'fetchedAt' => $cached['fetchedAt'] ?? gmdate('c', $lastSuccessTs),
        'stale' => true,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

echo json_encode([
    'videos' => [],
    'channelId' => CHANNEL_ID,
    'fetchedAt' => gmdate('c', $now),
    'stale' => true,
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
