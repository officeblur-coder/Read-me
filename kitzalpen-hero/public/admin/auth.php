<?php
/** admin account: one user, password hash in the data folder; session cookie only for the admin */
declare(strict_types=1);
if (!defined('KZ_STATS')) { http_response_code(404); exit; }
require dirname(__DIR__) . '/stats/lib.php';
if (is_file(__DIR__ . '/config.php')) require __DIR__ . '/config.php';
if (!defined('KZ_SETUP_KEY')) define('KZ_SETUP_KEY', '');   // no key: the account cannot be created from the web

session_name('kzadmin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/admin/', 'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off', 'httponly' => true, 'samesite' => 'Strict']);
session_start();
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: DENY');

function kz_account_file(): string { return kz_data_dir() . '/admin.json'; }
function kz_account(): ?array { $f = kz_account_file(); return file_exists($f) ? (json_decode((string) file_get_contents($f), true) ?: null) : null; }
function kz_logged_in(): bool { return !empty($_SESSION['kz_user']) && ($_SESSION['kz_ua'] ?? '') === hash('sha256', $_SERVER['HTTP_USER_AGENT'] ?? ''); }
function kz_csrf(): string { if (empty($_SESSION['kz_csrf'])) $_SESSION['kz_csrf'] = bin2hex(random_bytes(16)); return $_SESSION['kz_csrf']; }

/** login throttling: 8 failed attempts per 15 minutes and address */
function kz_throttled(bool $failed = false): bool {
  $f = kz_data_dir() . '/login-attempts.json'; $k = hash('sha256', kz_salt() . kz_client_ip()); $now = time();
  $all = file_exists($f) ? (json_decode((string) file_get_contents($f), true) ?: []) : [];
  foreach ($all as $kk => $list) { $all[$kk] = array_values(array_filter($list, fn($t) => $t > $now - 900)); if (!$all[$kk]) unset($all[$kk]); }
  if ($failed) { $all[$k][] = $now; }
  @file_put_contents($f, json_encode($all), LOCK_EX);
  return count($all[$k] ?? []) >= 8;
}
