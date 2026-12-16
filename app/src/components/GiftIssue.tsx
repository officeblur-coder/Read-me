// Emite card cadou virtual: alegi valoarea, datele cumpărătorului, „Pentru …” și urarea; la emitere se generează un cod QR nou.
// Cardul (9:16) se printează sau se descarcă imagine. Se folosește și pentru retipărirea unui card existent.
import { useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { lei } from "../lib/format";
import Icon from "./Icon";
import { GiftCardSvg, GiftPrint, downloadPng, printCard, type GiftData } from "./GiftCardQr";

const AMOUNTS = [50, 100, 150, 200, 300, 500];
const TZ = "Europe/Bucharest";
const today = (addDays = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(Date.now() + addDays * 864e5));
const num = (s: string) => Number(s.replace(",", ".")) || 0;
const MSGS = ["La mulți ani!", "Crăciun fericit și poftă bună!", "Cu drag, pentru o seară specială.", "Mulțumim că ești alături de noi!"];

/** previzualizarea cardului + print + descărcare */
export function GiftView({ data, onNew }: { data: GiftData; onNew?: () => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const [busy, setBusy] = useState(false);
  return <div className="gc-view">
    <GiftCardSvg ref={svg} className="gc-card" {...data} />
    <div className="gc-actions">
      <button className="qc-go" onClick={printCard}><Icon name="orders" size={18} />Printează cardul (9:16)</button>
      <button className="rbtn" disabled={busy} onClick={async () => { if (!svg.current) return; setBusy(true); try { await downloadPng(svg.current, `card-cadou-${data.code}.png`); } finally { setBusy(false); } }}>
        Descarcă imaginea (pentru WhatsApp / email)</button>
      {onNew && <button className="rbtn" onClick={onNew}>+ Emite alt card</button>}
    </div>
    <GiftPrint {...data} />
  </div>;
}

export default function GiftIssue({ onOpen }: { onOpen: (code: string) => void }) {
  const [amt, setAmt] = useState<number | null>(100);
  const [custom, setCustom] = useState("");
  const [f, setF] = useState({ name: "", phone: "", email: "", expires: today(365), to: "", message: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<(GiftData & { holder: string }) | null>(null);
  const value = custom ? num(custom) : amt || 0;

  async function issue() {
    if (!window.confirm(`Emiți un card cadou de ${lei(value)} pentru ${f.name}${f.to.trim() ? ` (pe card: ${f.to.trim()})` : ""}?`)) return;
    setBusy(true); setErr("");
    const { data, error } = await supabase.rpc("qr_issue", { p_amount: value, p_name: f.name, p_phone: f.phone, p_email: f.email, p_expires: f.expires || null,
      p_note: f.note, p_to: f.to, p_message: f.message });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setDone({ code: data.code, amount: Number(data.balance), to: data.gift_to, message: data.message, expires: data.expires_on, holder: data.holder_name });
  }
  const reset = () => { setDone(null); setErr(""); setAmt(100); setCustom(""); setF({ name: "", phone: "", email: "", expires: today(365), to: "", message: "", note: "" }); };

  if (done) return <div className="gc-wrap">
    <div className="gc-ok"><Icon name="check" size={22} /><div><b>Card emis: {lei(done.amount)}</b><span>Cod {done.code} · cumpărat de {done.holder}. Cardul e activ și poate fi scanat de ospătar.</span></div>
      <button className="rbtn" onClick={() => onOpen(done.code)}>Deschide în gestiune</button></div>
    <GiftView data={done} onNew={reset} />
  </div>;

  return <div className="gc-wrap gc-issue">
    <div className="gc-form">
      <p className="qc-lbl">Valoarea cardului</p>
      <div className="qc-amts">{AMOUNTS.map(a => <button key={a} aria-pressed={!custom && amt === a} onClick={() => { setAmt(a); setCustom(""); }}>{a} lei</button>)}
        <label className={`qc-custom ${custom ? "on" : ""}`}><input inputMode="decimal" value={custom} onChange={e => { setCustom(e.target.value.replace(/[^\d.,]/g, "").slice(0, 8)); setAmt(null); }} placeholder="Altă sumă" /></label></div>

      <p className="qc-lbl">Ce scrie pe card</p>
      <label className="fl"><span>Pentru (numele celui care primește cadoul)</span><input value={f.to} maxLength={40} onChange={e => setF({ ...f, to: e.target.value })} placeholder="ex. Maria" /></label>
      <label className="fl"><span>Urare (opțional, {160 - f.message.length} caractere rămase)</span><textarea rows={2} maxLength={160} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} placeholder="ex. La mulți ani!" /></label>
      <div className="qc-quick">{MSGS.map(m => <button key={m} onClick={() => setF({ ...f, message: m })}>{m}</button>)}</div>

      <p className="qc-lbl">Cine cumpără cardul</p>
      <div className="qc-grid">
        <label className="fl"><span>Nume *</span><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
        <label className="fl"><span>Telefon *</span><input inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></label>
        <label className="fl"><span>Email</span><input type="email" inputMode="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
        <label className="fl"><span>Valabil până la</span><input type="date" min={today()} value={f.expires} onChange={e => setF({ ...f, expires: e.target.value })} /></label>
      </div>
      <div className="qc-quick">{[["3 luni", 91], ["6 luni", 182], ["1 an", 365]].map(([l, d]) => <button key={l} onClick={() => setF({ ...f, expires: today(d as number) })}>{l}</button>)}
        <button onClick={() => setF({ ...f, expires: "" })}>Fără termen</button></div>
      <label className="fl"><span>Notă internă (nu apare pe card)</span><input value={f.note} onChange={e => setF({ ...f, note: e.target.value })} placeholder="ex. plătit cash" /></label>
      {err && <p className="qc-msg bad">{err}</p>}
      <button className="qc-go" disabled={busy || value <= 0 || !f.name.trim() || !f.phone.trim()} onClick={issue}>
        {busy ? "Se emite…" : `Emite cardul de ${value > 0 ? lei(value) : "…"} și generează QR-ul`}</button>
    </div>
    <div className="gc-prev"><p className="qc-lbl">Previzualizare (9:16)</p>
      <GiftCardSvg className="gc-card" preview code="LYRA-····-····" amount={value} to={f.to} message={f.message} expires={f.expires || null} /></div>
  </div>;
}
