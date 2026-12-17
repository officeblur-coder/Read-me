<?php
/** KitzAlpen admin – live statistics. First visit: create the account with the setup key. */
declare(strict_types=1);
define('KZ_STATS', 1);
require __DIR__ . '/auth.php';

$err = ''; $ok = ''; $users = kz_users(); $acc = $users ? true : false; $act = $_POST['act'] ?? ($_GET['act'] ?? '');
$login = function (string $u) { session_regenerate_id(true); $_SESSION['kz_user'] = $u; $_SESSION['kz_ua'] = hash('sha256', $_SERVER['HTTP_USER_AGENT'] ?? ''); header('Location: ./'); exit; };
$validUser = fn($u) => (bool) preg_match('/^[A-Za-z0-9._@-]{3,40}$/', $u);
if ($act === 'logout') { $_SESSION = []; session_destroy(); header('Location: ./'); exit; }
if ($_SERVER['REQUEST_METHOD'] === 'POST' && !hash_equals(kz_csrf(), (string) ($_POST['csrf'] ?? ''))) { $err = 'Sesiunea a expirat. Încercați din nou.'; $act = ''; }
if (!$acc && $act === 'setup') {
  $u = trim((string) ($_POST['user'] ?? '')); $p = (string) ($_POST['pass'] ?? '');
  if (KZ_SETUP_KEY === '' || !hash_equals(KZ_SETUP_KEY, trim((string) ($_POST['key'] ?? '')))) $err = 'Cheia de configurare nu este corectă.';
  elseif (!$validUser($u)) $err = 'Utilizator: 3–40 caractere (litere, cifre, . _ - @).';
  elseif (strlen($p) < 10) $err = 'Parola trebuie să aibă cel puțin 10 caractere.';
  elseif ($p !== (string) ($_POST['pass2'] ?? '')) $err = 'Parolele nu coincid.';
  else { kz_save_users([['user' => $u, 'hash' => password_hash($p, PASSWORD_DEFAULT), 'role' => 'admin', 'created' => date('c')]]); $login($u); }
}
if ($acc && $act === 'login') {
  $i = kz_find($users, trim((string) ($_POST['user'] ?? '')));
  if (kz_throttled()) $err = 'Prea multe încercări. Așteptați 15 minute.';
  elseif ($i !== null && password_verify((string) ($_POST['pass'] ?? ''), $users[$i]['hash'])) $login($users[$i]['user']);
  else { kz_throttled(true); usleep(600000); $err = 'Utilizator sau parolă greșită.'; }
}
if ($acc && kz_logged_in()) {
  $me = kz_find($users, $_SESSION['kz_user']);
  if ($act === 'password') {
    $p = (string) ($_POST['pass'] ?? '');
    if (!password_verify((string) ($_POST['old'] ?? ''), $users[$me]['hash'])) $err = 'Parola actuală nu este corectă.';
    elseif (strlen($p) < 10 || $p !== (string) ($_POST['pass2'] ?? '')) $err = 'Parola nouă: minimum 10 caractere, de două ori la fel.';
    else { $users[$me]['hash'] = password_hash($p, PASSWORD_DEFAULT); kz_save_users($users); $ok = 'Parola a fost schimbată.'; }
  }
  if (kz_is_admin() && $act === 'adduser') {
    $u = trim((string) ($_POST['user'] ?? '')); $p = (string) ($_POST['pass'] ?? '');
    if (count($users) >= KZ_MAX_USERS) $err = 'Sunt deja ' . KZ_MAX_USERS . ' utilizatori. Ștergeți unul întâi.';
    elseif (!$validUser($u)) $err = 'Utilizator: 3–40 caractere (litere, cifre, . _ - @).';
    elseif (kz_find($users, $u) !== null) $err = 'Acest utilizator există deja.';
    elseif (strlen($p) < 10) $err = 'Parola trebuie să aibă cel puțin 10 caractere.';
    else { $users[] = ['user' => $u, 'hash' => password_hash($p, PASSWORD_DEFAULT), 'role' => 'user', 'created' => date('c')]; kz_save_users($users); $ok = "Utilizatorul „{$u}” a fost adăugat."; }
  }
  if (kz_is_admin() && in_array($act, ['deluser', 'resetpass'], true)) {
    $i = kz_find($users, (string) ($_POST['user'] ?? ''));
    if ($i === null || $i === $me) $err = 'Acțiune nepermisă.';
    elseif ($act === 'deluser') { $name = $users[$i]['user']; array_splice($users, $i, 1); kz_save_users($users); $ok = "Utilizatorul „{$name}” a fost șters."; }
    else {
      $p = (string) ($_POST['pass'] ?? '');
      if (strlen($p) < 10) $err = 'Parola nouă trebuie să aibă cel puțin 10 caractere.';
      else { $users[$i]['hash'] = password_hash($p, PASSWORD_DEFAULT); kz_save_users($users); $ok = "Parola pentru „{$users[$i]['user']}” a fost schimbată."; }
    }
  }
}
$csrf = kz_csrf();
$h = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
?><!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>KitzAlpen · Statistici live</title>
<link rel="icon" href="/favicon.svg">
<style>
:root{--bg:#0f1512;--panel:#17201b;--panel2:#1d2822;--line:rgba(255,255,255,.08);--text:#eef1ec;--mute:#9aa79f;--gold:#d2b07a;--green:#5fd18b;--red:#ef7d6b;--blue:#7fb5e8}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--gold)}button,input,select{font:inherit}
.auth{min-height:100vh;display:grid;place-items:center;padding:20px}.auth form{width:min(420px,100%);background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:28px}
.auth h1{margin:0 0 4px;font:600 24px/1.2 Georgia,serif}.auth p{color:var(--mute);margin:0 0 18px}
label{display:block;margin:12px 0 6px;font-size:13px;color:var(--mute)}input{width:100%;padding:12px 14px;border-radius:10px;border:1px solid var(--line);background:#0c110e;color:var(--text)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 18px;border-radius:10px;border:0;background:var(--gold);color:#1a1a12;font-weight:700;cursor:pointer}
.btn.ghost{background:transparent;border:1px solid var(--line);color:var(--text)}.err{margin-top:12px;color:var(--red);font-size:14px}
header.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:12px 20px;background:rgba(15,21,18,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.brand{font:600 18px Georgia,serif;letter-spacing:.06em}.brand small{display:block;font:500 11px system-ui;letter-spacing:.2em;color:var(--gold);text-transform:uppercase}
.tabs{display:flex;gap:6px;margin-left:auto}.tab{padding:9px 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer;font-weight:600}
.tab.on{background:var(--text);color:var(--bg)}
main{max-width:1400px;margin:0 auto;padding:20px}
.grid{display:grid;gap:16px}.g4{grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}.g2{grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))}.g3{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
.card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px;min-width:0}
.card h2{margin:0 0 12px;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--mute);font-weight:700}
.kpi b{display:block;font:600 30px/1.1 Georgia,serif}.kpi span{color:var(--mute);font-size:13px}
.live-big{display:flex;align-items:center;gap:22px;flex-wrap:wrap}.live-big .n{font:600 78px/1 Georgia,serif}
.dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--green);box-shadow:0 0 0 0 rgba(95,209,139,.6);animation:pulse 1.8s infinite;margin-right:8px}
@keyframes pulse{70%{box-shadow:0 0 0 12px rgba(95,209,139,0)}100%{box-shadow:0 0 0 0 rgba(95,209,139,0)}}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--mute);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.06em}
td.num,th.num{text-align:right;white-space:nowrap}.path{color:var(--mute);font-size:12px;word-break:break-all}
.bar{position:relative}.bar i{position:absolute;inset:3px auto 3px 0;background:rgba(210,176,122,.16);border-radius:6px;z-index:0}.bar span{position:relative;z-index:1}
.feed{max-height:520px;overflow:auto}.feed li{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:14px}.feed time{color:var(--mute);font-variant-numeric:tabular-nums;min-width:52px}
.tag{display:inline-block;padding:1px 8px;border-radius:999px;background:var(--panel2);font-size:12px;color:var(--mute)}.tag.goal{background:rgba(95,209,139,.15);color:var(--green)}
.chart svg{display:block;width:100%;height:220px}.legend{display:flex;gap:16px;font-size:13px;color:var(--mute)}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
.toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:16px}.toolbar .tab{font-size:14px}
.empty{color:var(--mute);font-size:14px;padding:6px 0}.muted{color:var(--mute)}.hide{display:none}
.spark svg{display:block;width:100%;height:60px}
ul{list-style:none;margin:0;padding:0}
@media (max-width:640px){.live-big .n{font-size:58px}th.hm,td.hm{display:none}}
</style>
</head>
<body>
<?php if (!$acc): ?>
<div class="auth"><form method="post" autocomplete="off">
  <h1>Creați contul de administrator</h1><p>Prima configurare. Aveți nevoie de cheia de configurare primită.</p>
  <input type="hidden" name="act" value="setup"><input type="hidden" name="csrf" value="<?= $h($csrf) ?>">
  <label>Cheia de configurare</label><input name="key" required>
  <label>Utilizator</label><input name="user" required autocomplete="username">
  <label>Parolă (minimum 10 caractere)</label><input name="pass" type="password" required autocomplete="new-password">
  <label>Repetați parola</label><input name="pass2" type="password" required autocomplete="new-password">
  <p style="margin-top:18px"><button class="btn">Creează contul</button></p>
  <?php if ($err): ?><div class="err"><?= $h($err) ?></div><?php endif; ?>
</form></div>
<?php elseif (!kz_logged_in()): ?>
<div class="auth"><form method="post">
  <h1>KitzAlpen · Admin</h1><p>Statistici live ale site-ului kitzalpen.at</p>
  <input type="hidden" name="act" value="login"><input type="hidden" name="csrf" value="<?= $h($csrf) ?>">
  <label>Utilizator</label><input name="user" required autocomplete="username">
  <label>Parolă</label><input name="pass" type="password" required autocomplete="current-password">
  <p style="margin-top:18px"><button class="btn">Intră</button></p>
  <?php if ($err): ?><div class="err"><?= $h($err) ?></div><?php endif; ?>
</form></div>
<?php else: ?>
<header class="top">
  <div class="brand">KITZALPEN<small>Statistici live</small></div>
  <nav class="tabs"><button class="tab on" data-tab="live">Live</button><button class="tab" data-tab="rep">Rapoarte</button><button class="tab" data-tab="acc">Cont</button></nav>
</header>
<main>
  <?php if ($err): ?><div class="card err" style="margin-bottom:16px"><?= $h($err) ?></div><?php endif; ?>
  <?php if ($ok): ?><div class="card" style="margin-bottom:16px;color:var(--green)"><?= $h($ok) ?></div><?php endif; ?>
  <div id="dberr" class="card err hide" style="margin-bottom:16px;line-height:1.6"></div>
  <!-- LIVE -->
  <section id="tab-live">
    <div class="grid g2">
      <div class="card"><div class="live-big"><div><h2><span class="dot"></span>Acum pe site</h2><div class="n" id="liveN">–</div><span class="muted">vizitatori activi în ultimele 3 minute</span></div>
        <div style="flex:1;min-width:220px"><div class="spark" id="spark"></div><div class="muted" id="last30" style="font-size:13px"></div></div></div></div>
      <div class="card"><h2>Pagini deschise acum</h2><table><tbody id="livePages"></tbody></table></div>
    </div>
    <div class="grid g2" style="margin-top:16px">
      <div class="card"><h2>Vizitatori activi</h2><div style="overflow:auto"><table><thead><tr><th>Vizitator</th><th>Pagina curentă</th><th class="hm">Sursa</th><th class="num">Pe site</th><th class="num">Pag.</th></tr></thead><tbody id="liveTable"></tbody></table></div></div>
      <div class="card"><h2>Ce se întâmplă (live)</h2><ul class="feed" id="feed"></ul></div>
    </div>
  </section>
  <!-- REPORTS -->
  <section id="tab-rep" class="hide">
    <div class="toolbar"><button class="tab on" data-range="today">Azi</button><button class="tab" data-range="yesterday">Ieri</button><button class="tab" data-range="7d">7 zile</button><button class="tab" data-range="30d">30 zile</button><button class="tab" data-range="90d">90 zile</button><span class="muted" id="updated" style="margin-left:auto;font-size:13px"></span></div>
    <div class="grid g4" id="kpis"></div>
    <div class="card chart" style="margin-top:16px"><h2>Evoluție</h2><div class="legend"><span><i style="background:var(--gold)"></i>Vizitatori</span><span><i style="background:var(--blue)"></i>Pagini vizualizate</span></div><div id="chart"></div></div>
    <div class="grid g2" style="margin-top:16px">
      <div class="card"><h2>Cele mai vizitate pagini</h2><div id="tPages"></div></div>
      <div class="card"><h2>Timp și derulare pe pagină</h2><div id="tEngage"></div></div>
      <div class="card"><h2>De unde vin (surse)</h2><div id="tSources"></div></div>
      <div class="card"><h2>Tip de trafic</h2><div id="tMedium"></div><h2 style="margin-top:18px">Campanii (UTM)</h2><div id="tCampaigns"></div></div>
      <div class="card"><h2>Acțiuni importante</h2><div id="tEvents"></div></div>
      <div class="card"><h2>Detalii acțiuni</h2><div id="tDetails"></div></div>
      <div class="card"><h2>Pagini de intrare</h2><div id="tEntry"></div></div>
      <div class="card"><h2>Pagini de ieșire</h2><div id="tExit"></div></div>
    </div>
    <div class="grid g3" style="margin-top:16px">
      <div class="card"><h2>Țări</h2><div id="tCountries"></div></div>
      <div class="card"><h2>Limba site-ului</h2><div id="tLangs"></div></div>
      <div class="card"><h2>Dispozitive</h2><div id="tDevices"></div><h2 style="margin-top:18px">Browsere</h2><div id="tBrowsers"></div><h2 style="margin-top:18px">Sisteme</h2><div id="tOs"></div></div>
    </div>
    <p class="muted" style="font-size:12.5px;margin-top:18px">Fără cookie-uri pentru vizitatori și fără adrese IP salvate. Un vizitator este numărat o singură dată pe zi. Țara este aproximată din fusul orar al browserului.</p>
  </section>
  <!-- ACCOUNT -->
  <section id="tab-acc" class="hide">
    <div class="grid g2">
      <form class="card" method="post"><h2>Schimbă parola</h2><input type="hidden" name="act" value="password"><input type="hidden" name="csrf" value="<?= $h($csrf) ?>">
        <label>Parola actuală</label><input name="old" type="password" required autocomplete="current-password">
        <label>Parola nouă (minimum 10 caractere)</label><input name="pass" type="password" required autocomplete="new-password">
        <label>Repetați parola nouă</label><input name="pass2" type="password" required autocomplete="new-password">
        <p style="margin-top:16px"><button class="btn">Salvează</button></p></form>
      <div class="card"><h2>Sesiune</h2><p>Conectat ca <b><?= $h($_SESSION['kz_user']) ?></b><?= kz_is_admin() ? ' (administrator)' : '' ?>.</p><p class="muted" style="font-size:13px">Până la <?= KZ_MAX_USERS ?> utilizatori pot fi conectați în același timp, fiecare din browserul lui.</p><p><a class="btn ghost" href="?act=logout">Deconectare</a></p></div>
      <?php if (kz_is_admin()): ?>
      <div class="card"><h2>Utilizatori (<?= count($users) ?> / <?= KZ_MAX_USERS ?>)</h2>
        <table><tbody>
        <?php foreach ($users as $x): ?>
          <tr><td><b><?= $h($x['user']) ?></b><div class="path"><?= ($x['role'] ?? '') === 'admin' ? 'administrator' : 'utilizator' ?> · din <?= $h(substr((string) ($x['created'] ?? ''), 0, 10)) ?></div></td>
          <td class="num"><?php if ($x['user'] !== $_SESSION['kz_user']): ?>
            <form method="post" style="display:inline-flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><input type="hidden" name="csrf" value="<?= $h($csrf) ?>"><input type="hidden" name="user" value="<?= $h($x['user']) ?>">
              <input name="pass" type="password" placeholder="parolă nouă" autocomplete="new-password" style="width:150px;padding:8px 10px">
              <button class="btn ghost" name="act" value="resetpass" style="min-height:38px">Schimbă parola</button>
              <button class="btn ghost" name="act" value="deluser" style="min-height:38px;color:var(--red)" onclick="return confirm('Ștergeți utilizatorul <?= $h($x['user']) ?>?')">Șterge</button></form>
          <?php else: ?><span class="muted">(dvs.)</span><?php endif; ?></td></tr>
        <?php endforeach; ?>
        </tbody></table>
        <?php if (count($users) < KZ_MAX_USERS): ?>
        <form method="post" style="margin-top:16px"><input type="hidden" name="act" value="adduser"><input type="hidden" name="csrf" value="<?= $h($csrf) ?>">
          <label>Utilizator nou</label><input name="user" required autocomplete="off">
          <label>Parolă (minimum 10 caractere)</label><input name="pass" type="password" required autocomplete="new-password">
          <p style="margin-top:14px"><button class="btn">Adaugă utilizator</button></p></form>
        <?php endif; ?>
      </div>
      <?php endif; ?>
    </div>
  </section>
</main>
<script>
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const flag = (c) => c && c.length === 2 ? String.fromCodePoint(...[...c.toUpperCase()].map((x) => 127397 + x.charCodeAt(0))) : '🌐';
const COUNTRY = { AT: 'Austria', DE: 'Germania', CH: 'Elveția', NL: 'Olanda', BE: 'Belgia', RO: 'România', MD: 'Moldova', HU: 'Ungaria', CZ: 'Cehia', SK: 'Slovacia', PL: 'Polonia', SE: 'Suedia', DK: 'Danemarca', NO: 'Norvegia', FI: 'Finlanda', GB: 'Marea Britanie', IE: 'Irlanda', FR: 'Franța', IT: 'Italia', ES: 'Spania', PT: 'Portugalia', SI: 'Slovenia', HR: 'Croația', RS: 'Serbia', BG: 'Bulgaria', GR: 'Grecia', UA: 'Ucraina', US: 'SUA', CA: 'Canada', LU: 'Luxemburg', LI: 'Liechtenstein', IL: 'Israel', AE: 'Emirate' };
const DEV = { mobile: '📱 Mobil', tablet: '📟 Tabletă', desktop: '🖥️ Desktop' };
const MED = { direct: 'Direct (link salvat, tastat)', search: 'Motoare de căutare', social: 'Rețele sociale / WhatsApp', referral: 'Alte site-uri', campaign: 'Campanii', ai: 'Asistenți AI (ChatGPT…)' };
const LANG = { de: 'Germană', en: 'Engleză', nl: 'Olandeză', ro: 'Română', hu: 'Maghiară', cs: 'Cehă', pl: 'Poloneză', sv: 'Suedeză' };
const EV = { book_room: '🛏️ Click „Rezervă cameră”', book_chalet: '🏡 Click „Rezervă cabana”', booking_form: '📅 Căutare disponibilitate', whatsapp: '💬 WhatsApp', phone: '📞 Telefon', email: '✉️ E-mail',
  group_send: '👥 Cerere de grup trimisă', contact_send: '📨 Formular contact trimis', tour_open: '🔄 Tur 360° deschis', menu_dish: '🍽️ Preparat deschis în meniu', menu_search: '🔎 Căutare în meniu', menu_filter: '🥗 Filtru meniu',
  lang: '🌐 Schimbare limbă', season: '❄️☀️ Schimbare sezon', pdf: '📄 PDF meniu', outbound: '↗️ Link extern', map: '🗺️ Hartă / rută', webcam: '🎥 Webcam' };
const GOALS = new Set(['book_room', 'book_chalet', 'booking_form', 'whatsapp', 'phone', 'email', 'group_send', 'contact_send']);
const dur = (s) => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), x = s % 60; return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}:${String(x).padStart(2, '0')}`; };
const hm = (ts) => new Date(ts * 1000).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
async function get(u) {
  const r = await fetch(u, { credentials: 'same-origin', cache: 'no-store' }); if (r.status === 401) { location.reload(); throw 0; }
  const d = await r.json().catch(() => ({ error: 'http ' + r.status }));
  const box = document.getElementById('dberr');
  if (d.error) {
    box.classList.remove('hide');
    box.innerHTML = d.error === 'pdo_sqlite' ? '<b>Statisticile nu se pot salva: pe hosting lipsește extensia PHP „pdo_sqlite”.</b><br>cPanel → <b>Select PHP Version</b> (sau „PHP Selector”) → <b>Extensions</b> → bifați <b>pdo_sqlite</b> și <b>sqlite3</b> → Save. Apoi reîncărcați pagina.' : '<b>Eroare la baza de date:</b> ' + esc(d.msg || d.error);
    throw 0;
  }
  box.classList.add('hide'); return d;
}

function table(rows, label = (r) => esc(r.k || '—'), extra) {
  if (!rows || !rows.length) return '<p class="empty">Încă nu sunt date.</p>';
  const max = Math.max(...rows.map((r) => +r.n)); const sum = rows.reduce((a, r) => a + +r.n, 0);
  return `<table><tbody>${rows.map((r) => `<tr><td class="bar"><i style="width:${(r.n / max) * 100}%"></i><span>${label(r)}</span></td>${extra ? extra(r) : ''}<td class="num">${r.n}</td><td class="num muted">${Math.round((r.n / sum) * 100)}%</td></tr>`).join('')}</tbody></table>`;
}
function chart(series) {
  const W = 1000, H = 220, pad = 26, n = series.length, max = Math.max(1, ...series.map((s) => Math.max(s.v, s.p)));
  const bw = (W - pad) / n; let g = '';
  series.forEach((s, i) => {
    const x = pad + i * bw, hv = (s.v / max) * (H - 40), hp = (s.p / max) * (H - 40);
    g += `<rect x="${x + bw * 0.12}" y="${H - 22 - hp}" width="${bw * 0.36}" height="${hp}" rx="3" fill="#7fb5e8" opacity=".55"><title>${s.label}: ${s.p} pagini</title></rect>`;
    g += `<rect x="${x + bw * 0.5}" y="${H - 22 - hv}" width="${bw * 0.36}" height="${hv}" rx="3" fill="#d2b07a"><title>${s.label}: ${s.v} vizitatori</title></rect>`;
    if (n <= 31 || i % Math.ceil(n / 30) === 0) g += `<text x="${x + bw / 2}" y="${H - 6}" font-size="11" fill="#9aa79f" text-anchor="middle">${s.label}</text>`;
  });
  g += `<text x="0" y="14" font-size="11" fill="#9aa79f">${max}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${g}</svg>`;
}
function spark(arr) {
  const W = 300, H = 60, max = Math.max(1, ...arr); const pts = arr.map((v, i) => `${(i / (arr.length - 1)) * W},${H - 4 - (v / max) * (H - 10)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="0,${H} ${pts} ${W},${H}" fill="rgba(210,176,122,.15)" stroke="none"/><polyline points="${pts}" fill="none" stroke="#d2b07a" stroke-width="2"/></svg>`;
}
const pageName = (path, title) => `${esc((title || '').replace(/ · KitzAlpen.*$/, '') || path)}<div class="path">${esc(path)}</div>`;
const evText = (e) => e.type === 'pageview' ? `a deschis ${pageName(e.path, e.title)}` : `${EV[e.name] || esc(e.name)}${e.value ? ` <span class="tag">${esc(e.value)}</span>` : ''}<div class="path">${esc(e.path)}</div>`;

async function live() {
  try {
    const d = await get('api.php?q=live');
    $('#liveN').textContent = d.active.length;
    $('#spark').innerHTML = spark(d.perMinute);
    $('#last30').textContent = `Ultimele 30 de minute: ${d.last30} vizitatori · ${d.pv30} pagini vizualizate`;
    const pages = {}; d.active.forEach((a) => { const k = a.path; pages[k] = pages[k] || { n: 0, t: a.title }; pages[k].n++; });
    const pr = Object.entries(pages).sort((a, b) => b[1].n - a[1].n);
    $('#livePages').innerHTML = pr.length ? pr.map(([p, v]) => `<tr><td>${pageName(p, v.t)}</td><td class="num"><b>${v.n}</b></td></tr>`).join('') : '<tr><td class="empty">Nimeni pe site în acest moment.</td></tr>';
    $('#liveTable').innerHTML = d.active.length ? d.active.map((a) => `<tr><td>${flag(a.country)} ${esc(COUNTRY[a.country] || a.country || '')}<div class="path">${DEV[a.device] || ''} · ${esc(a.browser)} · ${esc(LANG[a.lang] || a.lang)}</div>${a.goals > 0 ? '<span class="tag goal">a contactat / rezervat</span>' : ''}</td><td>${pageName(a.path, a.title)}</td><td class="hm">${esc(a.src)}</td><td class="num">${dur(a.on)}</td><td class="num">${a.pages}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">Nimeni pe site în acest moment.</td></tr>';
    $('#feed').innerHTML = d.feed.length ? d.feed.map((e) => `<li><time>${hm(e.ts)}</time><span>${flag(e.country)}</span><div style="min-width:0">${evText(e)} ${GOALS.has(e.name) ? '<span class="tag goal">obiectiv</span>' : ''}</div></li>`).join('') : '<li class="empty">Nicio activitate în ultimele 3 ore.</li>';
  } catch (e) {}
}
let range = 'today';
async function report() {
  try {
    const d = await get(`api.php?q=summary&range=${range}`);
    const k = [['Vizitatori', d.visitors], ['Vizite (sesiuni)', d.sessions], ['Pagini vizualizate', d.pageviews], ['Pagini / vizită', d.ppv], ['Durata medie a vizitei', dur(d.avg)], ['Plecați după o pagină', d.bounce + '%'], ['Vizite cu contact / rezervare', d.conversions], ['Rata de conversie', d.convRate + '%']];
    $('#kpis').innerHTML = k.map(([l, v]) => `<div class="card kpi"><b>${v}</b><span>${l}</span></div>`).join('');
    $('#chart').innerHTML = chart(d.series);
    $('#tPages').innerHTML = table(d.pages, (r) => pageName(r.k, r.title), (r) => `<td class="num muted hm">${r.v} viz.</td>`);
    $('#tEngage').innerHTML = d.engage.length ? `<table><thead><tr><th>Pagina</th><th class="num">Timp mediu</th><th class="num">Derulare</th></tr></thead><tbody>${d.engage.map((r) => `<tr><td><span class="path" style="font-size:13px;color:var(--text)">${esc(r.k)}</span></td><td class="num">${dur(r.t)}</td><td class="num">${r.s}%</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Încă nu sunt date.</p>';
    $('#tSources').innerHTML = table(d.sources);
    $('#tMedium').innerHTML = table(d.medium, (r) => esc(MED[r.k] || r.k));
    $('#tCampaigns').innerHTML = table(d.campaigns);
    $('#tEvents').innerHTML = table(d.events, (r) => `${EV[r.k] || esc(r.k)}${GOALS.has(r.k) ? ' <span class="tag goal">obiectiv</span>' : ''}`);
    $('#tDetails').innerHTML = table(d.details.slice(0, 30), (r) => `<span class="tag">${EV[r.name] ? EV[r.name].replace(/^\S+\s/, '') : esc(r.name)}</span> ${esc(r.k)}`);
    $('#tEntry').innerHTML = table(d.entry); $('#tExit').innerHTML = table(d.exit);
    $('#tCountries').innerHTML = table(d.countries, (r) => `${flag(r.k)} ${esc(COUNTRY[r.k] || r.k || 'Necunoscut')}`);
    $('#tLangs').innerHTML = table(d.langs, (r) => esc(LANG[r.k] || r.k || '—'));
    $('#tDevices').innerHTML = table(d.devices, (r) => DEV[r.k] || esc(r.k)); $('#tBrowsers').innerHTML = table(d.browsers); $('#tOs').innerHTML = table(d.os);
    $('#updated').textContent = 'Actualizat ' + new Date().toLocaleTimeString('ro-RO');
  } catch (e) {}
}
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
  ['live', 'rep', 'acc'].forEach((t) => $('#tab-' + t).classList.toggle('hide', t !== b.dataset.tab));
  if (b.dataset.tab === 'rep') report();
}));
document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { range = b.dataset.range; document.querySelectorAll('[data-range]').forEach((x) => x.classList.toggle('on', x === b)); report(); }));
<?php if (in_array($act, ['adduser','deluser','resetpass','password'], true)): ?>document.querySelector('[data-tab=acc]').click();<?php endif; ?>
live(); setInterval(() => { if (!document.hidden) live(); }, 5000);
setInterval(() => { if (!document.hidden && !$('#tab-rep').classList.contains('hide')) report(); }, 60000);
</script>
<?php endif; ?>
</body>
</html>
