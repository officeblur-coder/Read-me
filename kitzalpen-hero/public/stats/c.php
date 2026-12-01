<?php
/** KitzAlpen statistics collector: receives small JSON beacons from the site (pageview, ping, event, leave). */
declare(strict_types=1);
define('KZ_STATS', 1);
require __DIR__ . '/lib.php';

header('Cache-Control: no-store');
// health check (no personal data): /stats/c.php?health
if (isset($_GET['health'])) {
  $r = ['php' => PHP_VERSION, 'pdo_sqlite' => extension_loaded('pdo_sqlite'), 'data_writable' => is_writable(kz_data_dir()), 'db' => false, 'events_10min' => null];
  try { $db = kz_db(); $q = $db->prepare('SELECT COUNT(*) FROM events WHERE ts > ?'); $q->execute([time() - 600]); $r['db'] = true; $r['events_10min'] = (int) $q->fetchColumn(); }
  catch (Throwable $e) { $r['error'] = substr($e->getMessage(), 0, 160); }
  kz_json($r); exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(204); exit; }
$host = 'kitzalpen.at';
$origin = strtolower((string) parse_url((string) ($_SERVER['HTTP_ORIGIN'] ?? $_SERVER['HTTP_REFERER'] ?? ''), PHP_URL_HOST));
if ($origin !== '' && !preg_match('/(^|\.)kitzalpen\.at$|^localhost$|^127\.0\.0\.1$/', $origin)) { http_response_code(204); exit; }
$ua = substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 400);
if (kz_is_bot($ua)) { http_response_code(204); exit; }
$raw = file_get_contents('php://input', false, null, 0, 6000) ?: '';
$in = json_decode($raw, true);
if (!is_array($in)) { http_response_code(204); exit; }

$s = fn($k, $n = 300) => mb_substr(trim((string) ($in[$k] ?? '')), 0, $n);
$type = $s('t', 12);
if (!in_array($type, ['pageview', 'ping', 'event', 'leave'], true)) { http_response_code(204); exit; }
$path = $s('p', 200); if ($path === '' || $path[0] !== '/') $path = '/';
$now = time(); $day = date('Y-m-d', $now);
$vid = substr(hash('sha256', kz_salt() . '|' . kz_client_ip() . '|' . $ua), 0, 20);

try {
  $db = kz_db();
  // simple flood protection: at most 240 beacons per visitor and 10 minutes
  $q = $db->prepare('SELECT COUNT(*) FROM events WHERE vid = ? AND ts > ?'); $q->execute([$vid, $now - 600]);
  if ((int) $q->fetchColumn() > 240) { http_response_code(204); exit; }

  // session: same visitor, active within the last 30 minutes
  $q = $db->prepare('SELECT * FROM sessions WHERE vid = ? AND last > ? ORDER BY last DESC LIMIT 1'); $q->execute([$vid, $now - 1800]);
  $sess = $q->fetch();
  $w = (int) ($in['w'] ?? 0);
  $lang = $s('l', 8); $blang = $s('bl', 12); $tz = $s('tz', 40);
  if (!$sess) {
    if ($type !== 'pageview') { http_response_code(204); exit; }   // no session from a stray ping
    [$src, $medium] = kz_source($s('r', 300), $s('us', 60), $host);
    $sess = [
      'sid' => substr(hash('sha256', $vid . $now . random_int(0, PHP_INT_MAX)), 0, 20), 'vid' => $vid, 'day' => $day, 'start' => $now, 'last' => $now, 'pages' => 0,
      'entry' => $path, 'exit_path' => $path, 'ref' => mb_substr((string) parse_url($s('r', 300), PHP_URL_HOST), 0, 80), 'src' => $src, 'medium' => $medium, 'campaign' => $s('uc', 80),
      'country' => kz_country($tz, $blang), 'lang' => $lang, 'device' => kz_device($ua, $w), 'browser' => kz_browser($ua), 'os' => kz_os($ua), 'goals' => 0,
    ];
    $db->prepare('INSERT INTO sessions (sid, vid, day, start, last, pages, entry, exit_path, ref, src, medium, campaign, country, lang, device, browser, os, goals)
      VALUES (:sid, :vid, :day, :start, :last, :pages, :entry, :exit_path, :ref, :src, :medium, :campaign, :country, :lang, :device, :browser, :os, :goals)')->execute($sess);
  }
  $isGoal = $type === 'event' && in_array($s('n', 40), ['book_room', 'book_chalet', 'whatsapp', 'phone', 'email', 'group_send', 'contact_send', 'booking_form'], true);
  if ($type === 'pageview') $db->prepare('UPDATE sessions SET last = ?, pages = pages + 1, exit_path = ? WHERE sid = ?')->execute([$now, $path, $sess['sid']]);
  else $db->prepare('UPDATE sessions SET last = ? WHERE sid = ?')->execute([$now, $sess['sid']]);
  if ($lang !== '') $db->prepare('UPDATE sessions SET lang = ? WHERE sid = ?')->execute([$lang, $sess['sid']]);
  if ($isGoal) $db->prepare('UPDATE sessions SET goals = goals + 1 WHERE sid = ?')->execute([$sess['sid']]);
  $db->prepare('INSERT INTO events (ts, day, vid, sid, type, path, title, name, value, ref, src, medium, campaign, country, lang, device, browser, os, dur, scroll)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')->execute([
    $now, $day, $vid, $sess['sid'], $type, $path, $s('ti', 140), $s('n', 40), $s('v', 140), $sess['ref'], $sess['src'], $sess['medium'], $sess['campaign'],
    $sess['country'], $lang ?: $sess['lang'], $sess['device'], $sess['browser'], $sess['os'], max(0, min(86400, (int) ($in['d'] ?? 0))), max(0, min(100, (int) ($in['sc'] ?? 0))),
  ]);
  kz_cleanup($db);
} catch (Throwable $e) { error_log('kz-stats: ' . $e->getMessage()); }
http_response_code(204);
