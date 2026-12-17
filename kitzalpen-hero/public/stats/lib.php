<?php
/**
 * KitzAlpen live statistics – shared code (collector + admin).
 * Privacy by design: no cookies for visitors, no IP addresses stored. A visitor is a daily hash of
 * IP + browser + a random salt that is replaced every day, so visits cannot be linked across days or to a person.
 */
declare(strict_types=1);
if (!defined('KZ_STATS')) { http_response_code(404); exit; }

date_default_timezone_set('Europe/Vienna');
// PHP 7.4 hosting: polyfill for PHP 8 helpers
if (!function_exists('str_contains')) { function str_contains(string $h, string $n): bool { return $n === '' || strpos($h, $n) !== false; } }

/** data folder: outside the web root when possible (…/kitzalpen-stats-data), else a protected folder here */
function kz_data_dir(): string {
  $out = dirname($_SERVER['DOCUMENT_ROOT'] ?: dirname(__DIR__)) . '/kitzalpen-stats-data';
  if ((is_dir($out) || @mkdir($out, 0750, true)) && is_writable($out)) return $out;
  $in = __DIR__ . '/data';
  if (!is_dir($in)) { @mkdir($in, 0750, true); }
  if (!file_exists("$in/.htaccess")) @file_put_contents("$in/.htaccess", "Require all denied\nDeny from all\n");
  return $in;
}

function kz_db(): PDO {
  static $db = null;
  if ($db) return $db;
  $file = kz_data_dir() . '/stats.sqlite'; $fresh = !file_exists($file);
  // wait for other writers instead of failing (several visitors write at the same moment)
  $db = new PDO('sqlite:' . $file, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_TIMEOUT => 8]);
  $db->exec('PRAGMA busy_timeout=8000');
  if ($fresh || $db->query('PRAGMA journal_mode')->fetchColumn() !== 'wal') { try { $db->exec('PRAGMA journal_mode=WAL'); } catch (Throwable $e) { /* another request is switching it */ } }
  $db->exec('PRAGMA synchronous=NORMAL');
  $db->exec("CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, day TEXT NOT NULL, vid TEXT NOT NULL, sid TEXT NOT NULL, type TEXT NOT NULL,
      path TEXT, title TEXT, name TEXT, value TEXT, ref TEXT, src TEXT, medium TEXT, campaign TEXT,
      country TEXT, lang TEXT, device TEXT, browser TEXT, os TEXT, dur INTEGER, scroll INTEGER);
    CREATE INDEX IF NOT EXISTS ev_ts ON events(ts);
    CREATE INDEX IF NOT EXISTS ev_day ON events(day, type);
    CREATE TABLE IF NOT EXISTS sessions (
      sid TEXT PRIMARY KEY, vid TEXT NOT NULL, day TEXT NOT NULL, start INTEGER NOT NULL, last INTEGER NOT NULL, pages INTEGER NOT NULL DEFAULT 0,
      entry TEXT, exit_path TEXT, ref TEXT, src TEXT, medium TEXT, campaign TEXT, country TEXT, lang TEXT, device TEXT, browser TEXT, os TEXT, goals INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS se_last ON sessions(last);
    CREATE INDEX IF NOT EXISTS se_day ON sessions(day);");
  return $db;
}

/** today's salt; yesterday's is deleted, so older hashes can never be recomputed */
function kz_salt(): string {
  $dir = kz_data_dir(); $day = date('Y-m-d'); $f = "$dir/salt-$day.txt";
  if (!file_exists($f)) {
    foreach (glob("$dir/salt-*.txt") ?: [] as $old) @unlink($old);
    @file_put_contents($f, bin2hex(random_bytes(32)), LOCK_EX);
  }
  return (string) @file_get_contents($f);
}

function kz_client_ip(): string { return (string) ($_SERVER['REMOTE_ADDR'] ?? ''); }

/** delete raw events after 400 days (sessions keep the aggregates) */
function kz_cleanup(PDO $db): void {
  if (random_int(1, 500) !== 1) return;
  $db->prepare('DELETE FROM events WHERE ts < ?')->execute([time() - 400 * 86400]);
  $db->prepare('DELETE FROM sessions WHERE last < ?')->execute([time() - 800 * 86400]);
}

/** country from the browser's time zone (no IP lookup) */
function kz_country(string $tz, string $lang): string {
  static $map = [
    'Europe/Vienna' => 'AT', 'Europe/Berlin' => 'DE', 'Europe/Busingen' => 'DE', 'Europe/Zurich' => 'CH', 'Europe/Amsterdam' => 'NL', 'Europe/Brussels' => 'BE', 'Europe/Luxembourg' => 'LU',
    'Europe/Bucharest' => 'RO', 'Europe/Chisinau' => 'MD', 'Europe/Budapest' => 'HU', 'Europe/Prague' => 'CZ', 'Europe/Bratislava' => 'SK', 'Europe/Warsaw' => 'PL', 'Europe/Stockholm' => 'SE',
    'Europe/Copenhagen' => 'DK', 'Europe/Oslo' => 'NO', 'Europe/Helsinki' => 'FI', 'Europe/London' => 'GB', 'Europe/Dublin' => 'IE', 'Europe/Paris' => 'FR', 'Europe/Rome' => 'IT', 'Europe/Madrid' => 'ES',
    'Europe/Lisbon' => 'PT', 'Europe/Ljubljana' => 'SI', 'Europe/Zagreb' => 'HR', 'Europe/Belgrade' => 'RS', 'Europe/Sofia' => 'BG', 'Europe/Athens' => 'GR', 'Europe/Kiev' => 'UA', 'Europe/Kyiv' => 'UA',
    'Europe/Vilnius' => 'LT', 'Europe/Riga' => 'LV', 'Europe/Tallinn' => 'EE', 'Europe/Istanbul' => 'TR', 'Europe/Moscow' => 'RU', 'Europe/Vaduz' => 'LI', 'Europe/Monaco' => 'MC',
    'America/New_York' => 'US', 'America/Chicago' => 'US', 'America/Denver' => 'US', 'America/Los_Angeles' => 'US', 'America/Toronto' => 'CA', 'Asia/Dubai' => 'AE', 'Asia/Jerusalem' => 'IL',
    'Asia/Tel_Aviv' => 'IL', 'Australia/Sydney' => 'AU', 'Asia/Tokyo' => 'JP', 'Asia/Shanghai' => 'CN', 'Asia/Kolkata' => 'IN', 'Asia/Riyadh' => 'SA',
  ];
  if (isset($map[$tz])) return $map[$tz];
  if (preg_match('/^[a-z]{2}-([A-Z]{2})$/', $lang, $m)) return $m[1];
  return '';
}

function kz_device(string $ua, int $w): string {
  if (preg_match('/iPad|Tablet/i', $ua) || ($w >= 700 && $w < 1100 && preg_match('/Mobile|Android/i', $ua))) return 'tablet';
  if (preg_match('/Mobi|iPhone|Android/i', $ua) || ($w > 0 && $w < 700)) return 'mobile';
  return 'desktop';
}
function kz_browser(string $ua): string {
  foreach (['Edg/' => 'Edge', 'OPR/' => 'Opera', 'SamsungBrowser' => 'Samsung', 'CriOS' => 'Chrome', 'FxiOS' => 'Firefox', 'Firefox/' => 'Firefox', 'Chrome/' => 'Chrome', 'Safari/' => 'Safari'] as $k => $v) if (str_contains($ua, $k)) return $v;
  return 'Other';
}
function kz_os(string $ua): string {
  foreach (['iPhone' => 'iOS', 'iPad' => 'iOS', 'Android' => 'Android', 'Windows' => 'Windows', 'Mac OS X' => 'macOS', 'CrOS' => 'ChromeOS', 'Linux' => 'Linux'] as $k => $v) if (str_contains($ua, $k)) return $v;
  return 'Other';
}
function kz_is_bot(string $ua): bool {
  return $ua === '' || (bool) preg_match('/bot|crawl|spider|slurp|headless|lighthouse|pingdom|monitor|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|scrapy|httpclient|axios|node-fetch/i', $ua);
}

/** traffic source from referrer / utm */
function kz_source(string $ref, string $utm, string $host): array {
  if ($utm !== '') return [mb_substr($utm, 0, 60), 'campaign'];
  if ($ref === '') return ['Direct', 'direct'];
  $h = strtolower((string) parse_url($ref, PHP_URL_HOST));
  $h = preg_replace('/^(www\.|m\.|l\.|lm\.)/', '', $h);
  if ($h === '' || $h === $host || $h === "www.$host") return ['Direct', 'direct'];
  $rules = [
    '/(^|\.)google\./' => ['Google', 'search'], '/(^|\.)bing\.com$/' => ['Bing', 'search'], '/duckduckgo\.com$/' => ['DuckDuckGo', 'search'], '/(^|\.)yahoo\./' => ['Yahoo', 'search'], '/ecosia\.org$/' => ['Ecosia', 'search'],
    '/(chatgpt\.com|openai\.com)$/' => ['ChatGPT', 'ai'], '/perplexity\.ai$/' => ['Perplexity', 'ai'], '/(gemini\.google\.com|bard\.google\.com)$/' => ['Gemini', 'ai'], '/copilot\.microsoft\.com$/' => ['Copilot', 'ai'], '/claude\.ai$/' => ['Claude', 'ai'],
    '/(facebook\.com|fb\.com|fb\.me)$/' => ['Facebook', 'social'], '/instagram\.com$/' => ['Instagram', 'social'], '/(whatsapp\.com|wa\.me)$/' => ['WhatsApp', 'social'], '/(t\.co|twitter\.com|x\.com)$/' => ['X', 'social'],
    '/linkedin\.com$/' => ['LinkedIn', 'social'], '/tiktok\.com$/' => ['TikTok', 'social'], '/youtube\.com$/' => ['YouTube', 'social'], '/pinterest\./' => ['Pinterest', 'social'],
    '/booking\.com$/' => ['Booking.com', 'referral'], '/tripadvisor\./' => ['Tripadvisor', 'referral'], '/kitzbuhelalpenpension\.at$/' => ['kitzbuhelalpenpension.at', 'referral'],
  ];
  foreach ($rules as $re => $v) if (preg_match($re, $h)) return $v;
  return [mb_substr($h, 0, 60), 'referral'];
}

function kz_json($data, int $code = 200): void {
  http_response_code($code); header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store');
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}
