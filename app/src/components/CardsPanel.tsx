// Carduri cadou cu cod QR: scanare, încărcare (recepție), consum (ospătar), gestiune (recepție).
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { lei } from "../lib/format";
import Icon from "./Icon";
import QrScanner from "./QrScanner";
import GiftIssue, { GiftView } from "./GiftIssue";

type Tx = { kind: "load" | "spend" | "block" | "unblock" | "edit"; amount: number; balance_after: number; note: string; by_name: string | null; created_at: string };
type Status = "active" | "expired" | "empty" | "blocked";
type Card = {
  exists: boolean; code: string; holder_name?: string; phone?: string; email?: string | null; balance?: number; loaded_total?: number; spent_total?: number;
  expires_on?: string | null; blocked?: boolean; note?: string; gift_to?: string; message?: string; virtual?: boolean; source?: string; created_at?: string; loaded_at?: string | null; status?: Status; tx?: Tx[];
};
type Row = Required<Pick<Card, "code" | "holder_name" | "phone" | "balance" | "loaded_total" | "spent_total" | "status">> & { email: string | null; expires_on: string | null; loaded_at: string | null; updated_at: string; created_at: string; source?: string };
type Waiter = { email: string; name: string; role: string };

const AMOUNTS = [50, 100, 150, 200, 500];
const ST: Record<Status, [string, string]> = { active: ["Activ", "ok"], expired: ["Expirat", "bad"], empty: ["Sold 0", "warn"], blocked: ["Blocat", "bad"] };
const TX: Record<Tx["kind"], string> = { load: "Încărcare", spend: "Consum", block: "Blocat", unblock: "Deblocat", edit: "Date actualizate" };
const TZ = "Europe/Bucharest";
const today = (addDays = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(Date.now() + addDays * 864e5));
const dmy = (iso?: string | null) => iso ? iso.slice(0, 10).split("-").reverse().join(".") : "fără termen";
const at = (iso: string) => new Date(iso).toLocaleString("ro-RO", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
const num = (s: string) => Number(s.replace(",", ".")) || 0;
/** câte zile mai e valabil cardul (din ziua de azi, ora României) */
function daysLeft(iso?: string | null) {
  if (!iso) return null;
  return Math.round((Date.parse(iso.slice(0, 10) + "T12:00:00Z") - Date.parse(today() + "T12:00:00Z")) / 864e5);
}
const leftLabel = (iso?: string | null) => {
  const d = daysLeft(iso);
  if (d == null) return "fără termen de valabilitate";
  if (d < 0) return `a expirat pe ${dmy(iso)}`;
  if (d === 0) return `valabil doar azi (${dmy(iso)})`;
  return `valabil încă ${d} ${d === 1 ? "zi" : "zile"} · până la ${dmy(iso)}`;
};

export default function CardsPanel({ mode }: { mode: "reception" | "waiter" }) {
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => { supabase.rpc("qr_me").then(({ data }) => setIsAdmin(!!data?.admin)); }, []);
  const [tab, setTab] = useState<"scan" | "issue" | "list">("scan");
  const [showCard, setShowCard] = useState(false);
  const [scan, setScan] = useState(false);
  const [codeIn, setCodeIn] = useState("");
  const [card, setCard] = useState<Card | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ m: string; bad?: boolean } | null>(null);
  // încărcare
  const [amt, setAmt] = useState<number | null>(null);
  const [custom, setCustom] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", email: "", expires: today(365), note: "" });
  // consum
  const [spend, setSpend] = useState("");
  const [spendNote, setSpendNote] = useState("");

  const say = (m: string, bad = false) => { setMsg({ m, bad }); if (!bad) setTimeout(() => setMsg(null), 4000); };
  const open = useCallback(async (code: string) => {
    setScan(false); setBusy(true); setMsg(null); setShowCard(false); setSpend(""); setSpendNote(""); setAmt(null); setCustom("");
    const { data, error } = await supabase.rpc("qr_lookup", { p_code: code });
    setBusy(false);
    if (error) { say(error.message, true); return; }
    const c = data as Card; setCard(c); setCodeIn(c.code); setTab("scan");
    setForm({ name: c.holder_name || "", phone: c.phone || "", email: c.email || "", expires: c.expires_on || (c.exists ? "" : today(365)), note: "" });
  }, []);

  const loadAmt = custom ? num(custom) : amt || 0;
  async function load() {
    if (!card) return;
    setBusy(true); setMsg(null);
    const { data, error } = await supabase.rpc("qr_load", { p_code: card.code, p_amount: loadAmt, p_name: form.name, p_phone: form.phone, p_email: form.email, p_expires: form.expires || null, p_note: form.note });
    setBusy(false);
    if (error) { say(error.message, true); return; }
    const c = data as Card; setCard(c); setAmt(null); setCustom("");
    say(loadAmt > 0 ? `Încărcat ${lei(loadAmt)}. Sold nou: ${lei(Number(c.balance))}.` : "Datele cardului au fost salvate.");
  }
  async function doSpend() {
    if (!card) return;
    const v = num(spend);
    if (!window.confirm(`Scazi ${lei(v)} de pe cardul lui ${card.holder_name}? Rămân ${lei(Math.max(0, Number(card.balance) - v))}.`)) return;
    setBusy(true); setMsg(null);
    const { data, error } = await supabase.rpc("qr_spend", { p_code: card.code, p_amount: v, p_note: spendNote });
    setBusy(false);
    if (error) { say(error.message, true); return; }
    const c = data as Card; setCard(c); setSpend(""); setSpendNote("");
    say(`Scăzut ${lei(v)}. Rămân pe card ${lei(Number(c.balance))}.`);
  }
  async function block(b: boolean) {
    if (!card) return;
    const why = b ? window.prompt("De ce blochezi cardul? (ex. pierdut)", "pierdut") : "";
    if (b && why === null) return;
    const { data, error } = await supabase.rpc("qr_block", { p_code: card.code, p_block: b, p_note: why || "" });
    if (error) say(error.message, true); else { setCard(data as Card); say(b ? "Cardul a fost blocat." : "Cardul a fost deblocat."); }
  }

  const st = card?.exists ? ST[card.status || "active"] : null;
  const canSpend = card?.exists && card.status === "active";
  return (
    <div className="qc">
      {mode === "reception" && <div className="qc-tabs">
        <button aria-pressed={tab === "scan"} onClick={() => setTab("scan")}><Icon name="tag" size={16} />Scanează / încarcă</button>
        <button aria-pressed={tab === "issue"} onClick={() => setTab("issue")}><Icon name="star" size={16} />Emite card virtual</button>
        <button aria-pressed={tab === "list"} onClick={() => setTab("list")}><Icon name="orders" size={16} />Gestiune carduri</button>
      </div>}

      {msg && <p className={`qc-msg ${msg.bad ? "bad" : ""}`}>{msg.m}</p>}

      {tab === "scan" && <>
        <div className="qc-find">
          <button className="qc-scanbtn" onClick={() => setScan(true)}><Icon name="search" size={22} />Scanează cardul</button>
          <form onSubmit={e => { e.preventDefault(); if (codeIn.trim()) open(codeIn); }}>
            <input value={codeIn} onChange={e => setCodeIn(e.target.value)} placeholder="sau scrie codul de pe card" aria-label="Codul cardului" />
            <button disabled={busy || !codeIn.trim()}>Caută</button>
          </form>
        </div>

        {card && <section className="qc-card">
          {card.exists ? <>
            <div className="qc-head">
              <div><small>CARD {card.code}{card.source === "cardapp" ? " · din CardApp" : ""}</small><b>{card.holder_name}</b><span>{card.phone}{card.email ? ` · ${card.email}` : ""}</span></div>
              <span className={`qc-st ${st![1]}`}>{st![0]}</span>
            </div>
            <div className="qc-bal"><small>SOLD</small><b className="num">{lei(Number(card.balance))}</b>
              <p className={`qc-valid ${(daysLeft(card.expires_on) ?? 999) <= 30 ? "soon" : ""}`}>{leftLabel(card.expires_on)}</p>
              <span>încărcat în total {lei(Number(card.loaded_total))} · consumat {lei(Number(card.spent_total))}</span></div>
          </> : <div className="qc-new"><b>Card nou: {card.code}</b><span>{mode === "reception" ? "Cardul nu e încă încărcat. Completează datele clientului și suma." : "Cardul nu e încărcat. Trimite clientul la recepție."}</span></div>}

          {/* consum: ospătar (și recepție) */}
          {canSpend && <div className="qc-spend">
            <p className="qc-lbl">Scade consumația</p>
            <div className="qc-row">
              <label className="qc-amt"><input inputMode="decimal" value={spend} onChange={e => setSpend(e.target.value.replace(/[^\d.,]/g, "").slice(0, 8))} placeholder="0" /><span>lei</span></label>
              <input className="qc-note" value={spendNote} onChange={e => setSpendNote(e.target.value)} placeholder="Masa / nr. bon (opțional)" />
            </div>
            {num(spend) > 0 && <p className="qc-hint">{num(spend) > Number(card.balance) ? `Soldul e doar ${lei(Number(card.balance))}. Diferența de ${lei(num(spend) - Number(card.balance))} se plătește separat.` : `Rămân pe card: ${lei(Number(card.balance) - num(spend))}`}</p>}
            <button className="qc-go spend" disabled={busy || num(spend) <= 0 || num(spend) > Number(card.balance)} onClick={doSpend}>Scade {num(spend) > 0 ? lei(num(spend)) : ""} de pe card</button>
          </div>}
          {card.exists && !canSpend && mode === "waiter" && <p className="qc-msg bad">{card.status === "expired" ? `Cardul a expirat pe ${dmy(card.expires_on)}.` : card.status === "blocked" ? "Cardul e blocat." : "Cardul nu mai are sold."}</p>}

          {/* încărcare: doar recepția */}
          {mode === "reception" && !card.blocked && <div className="qc-load">
            <p className="qc-lbl">{card.exists ? "Reîncarcă / modifică datele" : "Încarcă cardul"}</p>
            <div className="qc-amts">{AMOUNTS.map(a => <button key={a} aria-pressed={!custom && amt === a} onClick={() => { setAmt(amt === a ? null : a); setCustom(""); }}>{a} lei</button>)}
              <label className={`qc-custom ${custom ? "on" : ""}`}><input inputMode="decimal" value={custom} onChange={e => { setCustom(e.target.value.replace(/[^\d.,]/g, "").slice(0, 8)); setAmt(null); }} placeholder="Altă sumă" /></label></div>
            <div className="qc-grid">
              <label className="fl"><span>Nume client *</span><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
              <label className="fl"><span>Telefon *</span><input inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
              <label className="fl"><span>Email</span><input type="email" inputMode="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
              <label className="fl"><span>Valabil până la</span><input type="date" min={today()} value={form.expires} onChange={e => setForm({ ...form, expires: e.target.value })} /></label>
            </div>
            <div className="qc-quick">{[["3 luni", 91], ["6 luni", 182], ["1 an", 365]].map(([l, d]) => <button key={l} onClick={() => setForm({ ...form, expires: today(d as number) })}>{l}</button>)}
              <button onClick={() => setForm({ ...form, expires: "" })}>Fără termen</button></div>
            <label className="fl"><span>Notă (opțional)</span><input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="ex. cadou de Crăciun, plătit cash" /></label>
            <button className="qc-go" disabled={busy || (!card.exists && loadAmt <= 0) || !form.name.trim() || !form.phone.trim()} onClick={load}>
              {loadAmt > 0 ? `Încarcă ${lei(loadAmt)}` : "Salvează datele"}</button>
          </div>}
          {mode === "reception" && card.exists && !card.blocked && <div className="qc-print">
            <button className="rbtn" onClick={() => setShowCard(!showCard)}>{showCard ? "Ascunde cardul" : "Cardul 9:16 (print / imagine)"}</button>
            {showCard && <GiftView data={{ code: card.code, amount: Number(card.balance), to: card.gift_to, message: card.message, expires: card.expires_on }} />}
          </div>}
          {mode === "reception" && card.exists && <button className="qc-block" onClick={() => block(!card.blocked)}>{card.blocked ? "Deblochează cardul" : "Blochează cardul (pierdut / furat)"}</button>}

          {card.exists && (card.tx?.length || 0) > 0 && <div className="qc-tx"><p className="qc-lbl">Istoric</p>
            {card.tx!.map((t, i) => <div key={i}><span><b>{TX[t.kind]}</b><small>{at(t.created_at)}{t.by_name ? ` · ${t.by_name}` : ""}{t.note ? ` · ${t.note}` : ""}</small></span>
              <em className={t.kind === "spend" ? "minus" : t.kind === "load" ? "plus" : ""}>{t.kind === "spend" ? "−" : t.kind === "load" ? "+" : ""}{Number(t.amount) ? lei(Number(t.amount)) : ""}<small>sold {lei(Number(t.balance_after))}</small></em></div>)}</div>}
        </section>}
      </>}

      {tab === "issue" && mode === "reception" && <GiftIssue onOpen={c => open(c)} />}
      {tab === "list" && mode === "reception" && <CardsList onOpen={c => open(c)} isAdmin={isAdmin} />}
      {scan && <QrScanner onResult={open} onClose={() => setScan(false)} />}
    </div>
  );
}

// ziua emiterii, ora României
const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
const weekStart = () => { const t = today(); const wd = (new Date(t + "T12:00:00Z").getUTCDay() + 6) % 7; return today(-wd); };
const monthStart = () => today().slice(0, 8) + "01";
type Period = "all" | "today" | "yesterday" | "week" | "month" | "custom";
const PERIODS: [Period, string][] = [["all", "Oricând"], ["today", "Azi"], ["yesterday", "Ieri"], ["week", "Săptămâna asta"], ["month", "Luna asta"], ["custom", "Alege perioada"]];
const money = (n: number) => n.toFixed(2).replace(".", ",");

/** lista ca fișier CSV (se deschide în Excel), cu filtrele aplicate */
function downloadCsv(list: Row[], label: string) {
  const esc = (v: string | number | null | undefined) => { const t = String(v ?? ""); return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const head = ["Cod", "Sursa", "Nume", "Telefon", "Email", "Data emiterii", "Valoare incarcata (lei)", "Consumat (lei)", "Sold ramas (lei)", "Valabil pana la", "Stare"];
  const lines = list.map(r => [r.code, r.source === "cardapp" ? "CardApp" : "Lyra", r.holder_name, r.phone, r.email || "", dmy(dayOf(r.created_at)), money(Number(r.loaded_total)),
    money(Number(r.spent_total)), money(Number(r.balance)), r.expires_on ? dmy(r.expires_on) : "fara termen", ST[r.status][0]].map(esc).join(";"));
  const tot = (k: "loaded_total" | "spent_total" | "balance") => money(list.reduce((a, r) => a + Number(r[k]), 0));
  lines.push(["TOTAL", "", `${list.length} carduri`, "", "", "", tot("loaded_total"), tot("spent_total"), tot("balance"), "", ""].join(";"));
  const blob = new Blob(["\ufeff" + [head.join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const el = document.createElement("a"); el.href = URL.createObjectURL(blob); el.download = `carduri-cadou_${label}.csv`; el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 4000);
}

export function CardsList({ onOpen, isAdmin, readOnly = false }: { onOpen?: (code: string) => void; isAdmin: boolean; readOnly?: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [waiters, setWaiters] = useState<Waiter[]>([]);
  const [err, setErr] = useState("");
  const [f, setF] = useState<"all" | Status | "soon">(readOnly ? "all" : "active");
  const [q, setQ] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [from, setFrom] = useState(today(-7));
  const [to, setTo] = useState(today());
  const [nw, setNw] = useState({ email: "", name: "" });
  const load = useCallback(() => supabase.rpc("qr_overview").then(({ data, error }) => {
    if (error) { setErr(error.message); return; }
    setRows((data?.cards || []) as Row[]); setWaiters((data?.waiters || []) as Waiter[]);
  }), []);
  useEffect(() => { load(); }, [load]);
  const soon = today(30);
  // perioada emiterii: [de la, până la] inclusiv
  const range = useMemo((): [string, string] | null => {
    if (period === "today") return [today(), today()];
    if (period === "yesterday") return [today(-1), today(-1)];
    if (period === "week") return [weekStart(), today()];
    if (period === "month") return [monthStart(), today()];
    if (period === "custom") return from <= to ? [from, to] : [to, from];
    return null;
  }, [period, from, to]);
  const inRange = useMemo(() => (rows || []).filter(r => !range || (dayOf(r.created_at) >= range[0] && dayOf(r.created_at) <= range[1])), [rows, range]);
  const list = useMemo(() => inRange.filter(r => (f === "all" || (f === "soon" ? r.status === "active" && !!r.expires_on && r.expires_on <= soon : r.status === f))
    && (!q.trim() || `${r.code} ${r.holder_name} ${r.phone} ${r.email || ""}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => b.created_at.localeCompare(a.created_at)), [inRange, f, q, soon]);
  if (err) return <p className="qc-msg bad">{err}</p>;
  if (!rows) return <p className="muted">Se încarcă…</p>;
  const active = rows.filter(r => r.status === "active");
  const sum = (l: Row[], k: "balance" | "loaded_total" | "spent_total") => l.reduce((a, r) => a + Number(r[k]), 0);
  const plabel = range ? (range[0] === range[1] ? dmy(range[0]) : `${dmy(range[0])} – ${dmy(range[1])}`) : "toate";
  async function addWaiter() {
    const { error } = await supabase.rpc("qr_set_user", { p_email: nw.email, p_name: nw.name, p_role: "waiter" });
    if (error) setErr(error.message); else { setNw({ email: "", name: "" }); load(); }
  }
  return <div className="qc-list">
    <div className="qc-stats">
      <div><small>CARDURI ACTIVE</small><b className="num">{active.length}</b><span>din {rows.length} încărcate</span></div>
      <div><small>SOLD ACTIV (DE CONSUMAT)</small><b className="num">{lei(sum(active, "balance"))}</b><span>pe cardurile active</span></div>
      <div><small>ÎNCĂRCAT ÎN TOTAL</small><b className="num">{lei(sum(rows, "loaded_total"))}</b><span>consumat {lei(sum(rows, "spent_total"))}</span></div>
      <div><small>EXPIRĂ ÎN 30 ZILE</small><b className="num">{rows.filter(r => r.status === "active" && r.expires_on && r.expires_on <= soon).length}</b><span>{lei(sum(rows.filter(r => r.status === "active" && !!r.expires_on && r.expires_on <= soon), "balance"))} sold</span></div>
    </div>
    <div className="qc-period"><span className="qc-lbl">Emise</span>
      {PERIODS.map(([k, l]) => <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k)}>{l}</button>)}
      {period === "custom" && <span className="qc-range"><input type="date" value={from} max={today()} onChange={e => setFrom(e.target.value)} aria-label="De la" /><span>–</span>
        <input type="date" value={to} max={today()} onChange={e => setTo(e.target.value)} aria-label="Până la" /></span>}
    </div>
    <div className="qc-psum"><span>Emise {range ? plabel : "în total"}: <b>{inRange.length}</b> carduri</span><span>valoare <b>{lei(sum(inRange, "loaded_total"))}</b></span>
      <span>consumat <b>{lei(sum(inRange, "spent_total"))}</b></span><span>sold rămas <b>{lei(sum(inRange, "balance"))}</b></span>
      <button className="rbtn" disabled={!list.length} onClick={() => downloadCsv(list, range ? (range[0] === range[1] ? range[0] : `${range[0]}_${range[1]}`) : "toate")}>Descarcă lista ({list.length}) · Excel</button></div>
    <div className="qc-filters">{([["active", "Active"], ["soon", "Expiră curând"], ["empty", "Sold 0"], ["expired", "Expirate"], ["blocked", "Blocate"], ["all", "Toate"]] as const).map(([k, l]) =>
      <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
      <input placeholder="Caută cod, nume, telefon…" value={q} onChange={e => setQ(e.target.value)} /></div>
    <div className="qc-table">
      {list.length === 0 && <p className="muted" style={{ padding: 16 }}>Niciun card aici.</p>}
      {list.map(r => <button key={r.code} className={readOnly ? "ro" : ""} onClick={() => !readOnly && onOpen?.(r.code)}>
        <span><b>{r.holder_name}</b><small>{r.code}{r.source === "cardapp" ? " (CardApp)" : ""}{r.phone ? ` · ${r.phone}` : ""}{r.email ? ` · ${r.email}` : ""}</small></span>
        <span className="num"><b>{lei(Number(r.balance))}</b><small>din {lei(Number(r.loaded_total))}</small></span>
        <span><small>emis {dmy(dayOf(r.created_at))}</small>{r.expires_on ? `până la ${dmy(r.expires_on)}` : "fără termen"}</span>
        <span className={`qc-st ${ST[r.status][1]}`}>{ST[r.status][0]}</span>
      </button>)}
    </div>
    {isAdmin && !readOnly && <div className="qc-waiters"><p className="qc-lbl">Conturi de ospătar</p>
      {waiters.map(w => <div key={w.email}><b>{w.name}</b><small>{w.email}</small>
        <button onClick={async () => { if (!window.confirm(`Scoți accesul pentru ${w.email}?`)) return; await supabase.rpc("qr_set_user", { p_email: w.email, p_name: w.name, p_role: "none" }); load(); }}>Scoate</button></div>)}
      <div className="qc-add"><input placeholder="email (creat întâi în Supabase)" value={nw.email} onChange={e => setNw({ ...nw, email: e.target.value })} />
        <input placeholder="nume" value={nw.name} onChange={e => setNw({ ...nw, name: e.target.value })} />
        <button disabled={!nw.email.includes("@")} onClick={addWaiter}>Adaugă ospătar</button></div>
    </div>}
  </div>;
}
