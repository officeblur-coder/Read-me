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

const KZ_MAX_USERS = 3;
function kz_account_file(): string { return kz_data_dir() . '/admin.json'; }
/** accounts: up to 3 users (the first one is the administrator and manages the others) */
function kz_users(): array {
  $f = kz_account_file(); if (!file_exists($f)) return [];
  $d = json_decode((string) file_get_contents($f), true) ?: [];
  if (isset($d['user'])) $d = ['users' => [['user' => $d['user'], 'hash' => $d['hash'], 'role' => 'admin', 'created' => $d['created'] ?? date('c')]]];   // old single account
  return $d['users'] ?? [];
}
function kz_save_users(array $users): void { file_put_contents(kz_account_file(), json_encode(['users' => array_values($users)]), LOCK_EX); @chmod(kz_account_file(), 0600); }
function kz_find(array $users, string $u): ?int { foreach ($users as $i => $x) if (hash_equals(strtolower($x['user']), strtolower($u))) return $i; return null; }
function kz_logged_in(): bool {
  if (empty($_SESSION['kz_user']) || ($_SESSION['kz_ua'] ?? '') !== hash('sha256', $_SERVER['HTTP_USER_AGENT'] ?? '')) return false;
  return kz_find(kz_users(), $_SESSION['kz_user']) !== null;   // a removed user is logged out at once
}
function kz_is_admin(): bool { $u = kz_users(); $i = kz_find($u, (string) ($_SESSION['kz_user'] ?? '')); return $i !== null && ($u[$i]['role'] ?? '') === 'admin'; }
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
