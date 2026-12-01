<?php
/** JSON for the dashboard: ?q=live | ?q=summary&range=today|yesterday|7d|30d|90d */
declare(strict_types=1);
define('KZ_STATS', 1);
require __DIR__ . '/auth.php';
if (!kz_logged_in()) { kz_json(['error' => 'auth'], 401); exit; }
session_write_close();
if (!extension_loaded('pdo_sqlite')) { kz_json(['error' => 'pdo_sqlite'], 500); exit; }
try { $db = kz_db(); } catch (Throwable $e) { kz_json(['error' => 'db', 'msg' => substr($e->getMessage(), 0, 200)], 500); exit; }
$now = time();

if (($_GET['q'] ?? '') === 'live') {
  $act = $db->prepare('SELECT sid, start, last, pages, exit_path AS path, entry, src, medium, country, lang, device, browser, os, goals FROM sessions WHERE last > ? ORDER BY last DESC LIMIT 200');
  $act->execute([$now - 180]); $active = $act->fetchAll();
  // page title of the current page
  $t = $db->prepare("SELECT title FROM events WHERE sid = ? AND type = 'pageview' ORDER BY id DESC LIMIT 1");
  foreach ($active as &$a) { $t->execute([$a['sid']]); $a['title'] = (string) $t->fetchColumn(); $a['on'] = $now - (int) $a['start']; unset($a['sid']); } unset($a);
  $feed = $db->prepare("SELECT ts, type, path, title, name, value, country, device, src FROM events WHERE ts > ? AND type IN ('pageview','event') ORDER BY id DESC LIMIT 60");
  $feed->execute([$now - 3 * 3600]);
  $m30 = $db->prepare('SELECT COUNT(*) FROM sessions WHERE last > ?'); $m30->execute([$now - 1800]);
  $pv30 = $db->prepare("SELECT COUNT(*) FROM events WHERE type = 'pageview' AND ts > ?"); $pv30->execute([$now - 1800]);
  // visitors per minute, last 30 minutes
  $pm = $db->prepare("SELECT (ts / 60) AS m, COUNT(DISTINCT sid) AS n FROM events WHERE ts > ? GROUP BY m"); $pm->execute([$now - 1800]);
  $mins = array_fill(0, 30, 0); foreach ($pm->fetchAll() as $r) { $i = 29 - (intdiv($now, 60) - (int) $r['m']); if ($i >= 0 && $i < 30) $mins[$i] = (int) $r['n']; }
  kz_json(['now' => $now, 'active' => $active, 'feed' => $feed->fetchAll(), 'last30' => (int) $m30->fetchColumn(), 'pv30' => (int) $pv30->fetchColumn(), 'perMinute' => $mins]);
  exit;
}

$range = $_GET['range'] ?? 'today';
$today = strtotime('today');
switch ($range) {   // (no match(): the hosting runs PHP 7.4)
  case 'yesterday': [$from, $to, $hourly] = [$today - 86400, $today, true]; break;
  case '7d': [$from, $to, $hourly] = [$today - 6 * 86400, $now + 1, false]; break;
  case '30d': [$from, $to, $hourly] = [$today - 29 * 86400, $now + 1, false]; break;
  case '90d': [$from, $to, $hourly] = [$today - 89 * 86400, $now + 1, false]; break;
  default: [$from, $to, $hourly] = [$today, $now + 1, true];
}
$one = function (string $sql, array $p = []) use ($db) { $q = $db->prepare($sql); $q->execute($p); return $q->fetchColumn(); };
$all = function (string $sql, array $p = []) use ($db) { $q = $db->prepare($sql); $q->execute($p); return $q->fetchAll(); };
$P = [$from, $to];

$sessions = (int) $one('SELECT COUNT(*) FROM sessions WHERE start >= ? AND start < ?', $P);
$visitors = (int) $one('SELECT COUNT(*) FROM (SELECT DISTINCT day, vid FROM sessions WHERE start >= ? AND start < ?)', $P);
$pageviews = (int) $one("SELECT COUNT(*) FROM events WHERE type = 'pageview' AND ts >= ? AND ts < ?", $P);
$bounces = (int) $one('SELECT COUNT(*) FROM sessions WHERE start >= ? AND start < ? AND pages <= 1 AND goals = 0', $P);
$avg = (int) $one('SELECT AVG(last - start) FROM sessions WHERE start >= ? AND start < ?', $P);
$conv = (int) $one('SELECT COUNT(*) FROM sessions WHERE start >= ? AND start < ? AND goals > 0', $P);
$top = fn(string $col, string $tbl = 'sessions', string $ts = 'start', int $n = 12, string $extra = '') => $all("SELECT $col AS k, COUNT(*) AS n FROM $tbl WHERE $ts >= ? AND $ts < ? $extra GROUP BY k ORDER BY n DESC LIMIT $n", $P);

$pages = $all("SELECT path AS k, MAX(title) AS title, COUNT(*) AS n, COUNT(DISTINCT sid) AS v FROM events WHERE type = 'pageview' AND ts >= ? AND ts < ? GROUP BY path ORDER BY n DESC LIMIT 20", $P);
$engage = $all("SELECT path AS k, ROUND(AVG(dur)) AS t, ROUND(AVG(scroll)) AS s, COUNT(*) AS n FROM events WHERE type = 'leave' AND dur > 0 AND ts >= ? AND ts < ? GROUP BY path ORDER BY n DESC LIMIT 20", $P);
$events = $all("SELECT name AS k, COUNT(*) AS n FROM events WHERE type = 'event' AND ts >= ? AND ts < ? GROUP BY name ORDER BY n DESC", $P);
$details = $all("SELECT name, value AS k, COUNT(*) AS n FROM events WHERE type = 'event' AND value <> '' AND ts >= ? AND ts < ? GROUP BY name, value ORDER BY n DESC LIMIT 80", $P);

if ($hourly) {
  $rows = $all("SELECT CAST(strftime('%H', start, 'unixepoch', 'localtime') AS INTEGER) AS b, COUNT(*) AS s, COUNT(DISTINCT vid) AS v FROM sessions WHERE start >= ? AND start < ? GROUP BY b", $P);
  $pvr = $all("SELECT CAST(strftime('%H', ts, 'unixepoch', 'localtime') AS INTEGER) AS b, COUNT(*) AS p FROM events WHERE type = 'pageview' AND ts >= ? AND ts < ? GROUP BY b", $P);
  $series = []; for ($h = 0; $h < 24; $h++) $series[] = ['label' => sprintf('%02d', $h), 'v' => 0, 'p' => 0];
  foreach ($rows as $r) $series[(int) $r['b']]['v'] = (int) $r['v'];
  foreach ($pvr as $r) $series[(int) $r['b']]['p'] = (int) $r['p'];
} else {
  $rows = $all('SELECT day AS b, COUNT(DISTINCT vid) AS v FROM sessions WHERE start >= ? AND start < ? GROUP BY day', $P);
  $pvr = $all("SELECT day AS b, COUNT(*) AS p FROM events WHERE type = 'pageview' AND ts >= ? AND ts < ? GROUP BY day", $P);
  $series = []; for ($d = $from; $d < $to; $d += 86400) $series[date('Y-m-d', $d)] = ['label' => date('d.m', $d), 'v' => 0, 'p' => 0];
  foreach ($rows as $r) if (isset($series[$r['b']])) $series[$r['b']]['v'] = (int) $r['v'];
  foreach ($pvr as $r) if (isset($series[$r['b']])) $series[$r['b']]['p'] = (int) $r['p'];
  $series = array_values($series);
}

kz_json([
  'range' => $range, 'visitors' => $visitors, 'sessions' => $sessions, 'pageviews' => $pageviews, 'bounce' => $sessions ? round($bounces * 100 / $sessions) : 0,
  'avg' => $avg, 'conversions' => $conv, 'convRate' => $sessions ? round($conv * 100 / $sessions, 1) : 0, 'ppv' => $sessions ? round($pageviews / $sessions, 1) : 0,
  'series' => $series, 'pages' => $pages, 'engage' => $engage, 'entry' => $top('entry'), 'exit' => $top('exit_path'),
  'sources' => $top('src', 'sessions', 'start', 15), 'medium' => $top('medium'), 'campaigns' => $top('campaign', 'sessions', 'start', 10, "AND campaign <> ''"),
  'countries' => $top('country', 'sessions', 'start', 15), 'langs' => $top('lang'), 'devices' => $top('device'), 'browsers' => $top('browser'), 'os' => $top('os'),
  'events' => $events, 'details' => $details,
]);
