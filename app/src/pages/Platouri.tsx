// Registru platouri de sărbători: lyrasdelivery.ro/platouri (separat de meniul online)
//  • recepția (contul platouri@ sau un cont de recepție) introduce comenzile și trimite clientului cererea de plată pe email
//  • Simona (simona@) vede tot, bifează „verificat” și printează
//  • clientul plătește integral din linkul primit: /platouri/plata/<token>
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { lei } from "../lib/format";
import Icon from "../components/Icon";
import Wordmark from "../components/Wordmark";
import { Login } from "./Reception";

type Line = { name: string; qty: number; price: number };
type PO = {
  id: string; number: number; name: string; phone: string; address: string; email: string | null; lines: Line[]; qty: number; total: number;
  dispatcher: string; order_date: string; delivery_date: string; delivery_time: string; note: string;
  pay_method: PM; pay_cash?: number | null; pay_card?: number | null; gift_code?: string | null; tip?: number | null; paid_by: string | null; order_no?: number | null;
  delivered_at?: string | null; delivered_by?: string | null;
  pay_status: "none" | "sent" | "paid"; pay_sent_at: string | null; pay_sent_count: number; paid_at: string | null;
  verified_at: string | null; verified_by: string | null; cancelled: boolean; created_by: string | null; created_at: string;
};
// „tichete” rămâne doar pentru comenzile vechi: nu mai apare ca opțiune
type PM = "online" | "cash" | "card" | "mixt" | "giftcard" | "tichete" | "protocol";
const PM_PICK: PM[] = ["online", "cash", "card", "mixt", "giftcard", "protocol"];
const PM_LABEL: Record<PM, string> = { online: "Online (link pe email)", cash: "Cash la recepție", card: "Card la POS", mixt: "Cash + card", giftcard: "Card cadou Lyra", tichete: "Tichete de vacanță (vechi)", protocol: "Protocol" };
const PM_SHORT: Record<PM, string> = { online: "online", cash: "cash", card: "card la POS", mixt: "cash + card", giftcard: "card cadou Lyra", tichete: "tichete de vacanță", protocol: "protocol" };
const PM_HINT: Record<PM, string> = { online: "clientul primește linkul pe email, plata se confirmă singură", cash: "recepția bifează „achitat” când primește banii",
  card: "plată cu cardul la POS, la recepție; se bifează „achitat”", mixt: "o parte cash, o parte cu cardul; scrii cât din fiecare", giftcard: "recepția bifează „achitat”; soldul cardului se scade separat", tichete: "recepția bifează „achitat” când primește tichetele", protocol: "fără plată (din partea casei)" };
// cash + card: „120 cash + 135 card”
const splitTxt = (o: { pay_cash?: number | null; pay_card?: number | null }) => `${lei(Number(o.pay_cash || 0))} cash + ${lei(Number(o.pay_card || 0))} card`;
// produsele grupate: „Platou Festiv Signature Lyra (1,8 kg)” și „Platou Festiv Signature Lyra” sunt același produs (fără gramaj / paranteze)
const baseName = (n: string) => n.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
const pkey = (n: string) => /signature/i.test(n) ? "signature" : baseName(n).toLowerCase();
// comanda nu mai așteaptă bani: achitată sau de protocol
const settled = (o: { pay_status: string; pay_method?: string }) => o.pay_status === "paid" || o.pay_method === "protocol";
type Product = { id: number; name: string; price: number };
type Me = { role: "editor" | "checker"; name: string };
type Draft = Omit<PO, "pay_cash" | "pay_card" | "gift_code" | "tip" | "id" | "number" | "qty" | "total" | "lines" | "pay_status" | "pay_sent_at" | "pay_sent_count" | "paid_at" | "verified_at" | "verified_by" | "cancelled" | "created_by" | "created_at" | "email" | "paid_by" | "order_no" | "delivered_at" | "delivered_by"> & {
  id?: string; email: string; pay_cash: string; pay_card: string; gift_code: string; tip: string; lines: { name: string; qty: string; price: string }[];
};

const TZ = "Europe/Bucharest";
const today = (add = 0) => { const d = new Date(Date.now() + add * 864e5); return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); };
const dmy = (iso: string) => { const [y, m, d] = iso.split("-"); return `${d}.${m}.${y}`; };
const WD = ["duminică", "luni", "marți", "miercuri", "joi", "vineri", "sâmbătă"];
const dayName = (iso: string) => WD[new Date(iso + "T12:00:00").getDay()];
const at = (iso: string | null) => iso ? new Date(iso).toLocaleString("ro-RO", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
const empty = (): Draft => ({ name: "", phone: "", address: "", email: "", dispatcher: "", order_date: today(), delivery_date: "", delivery_time: "", note: "", pay_method: "online", pay_cash: "", pay_card: "", gift_code: "", tip: "", lines: [{ name: "", qty: "1", price: "" }] });
const num = (s: string) => Number(String(s).replace(",", ".")) || 0;
// o sticlă de vin din partea casei la fiecare Platou Festiv
const wineOf = (lines: { name: string; qty: number | string }[]) => lines.reduce((a, l) => a + (/^platou festiv/i.test(l.name.trim()) ? num(String(l.qty)) : 0), 0);
// termenele de pe afiș: Crăciun comenzi până pe 22 dec. (livrare 24), Revelion până pe 29 dec. (livrare 31); precomandă minimum 24 h
const YEAR = Number(today().slice(0, 4)) + (today().slice(5, 7) === "01" ? -1 : 0);
const XMAS = `${YEAR}-12-24`, NYE = `${YEAR}-12-31`;
function termWarnings(delivery: string, isNew: boolean): string[] {
  if (!delivery) return [];
  const w: string[] = [], t = today();
  if (isNew && delivery <= t) w.push("Precomanda se face cu minimum 24 de ore înainte (livrarea e azi sau în trecut).");
  if (delivery < `${YEAR}-12-02`) w.push("Produsele de sărbători sunt disponibile din 2 decembrie.");
  if (isNew && delivery === XMAS && t > `${YEAR}-12-22`) w.push("Comenzile pentru Crăciun se primesc până pe 22 decembrie.");
  if (isNew && delivery === NYE && t > `${YEAR}-12-29`) w.push("Comenzile pentru Revelion se primesc până pe 29 decembrie.");
  return w;
}

export default function Platouri() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    document.title = "Registru platouri · Lyra";
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) { setMe(undefined); return; }
    supabase.rpc("platter_me").then(({ data }) => setMe((data as Me) || null));
  }, [session]);
  if (!ready) return null;
  if (!session) return <Login title="Registru platouri" />;
  if (me === undefined) return <div className="login"><p className="muted">Se verifică accesul…</p></div>;
  if (!me) return (
    <div className="login"><form onSubmit={e => { e.preventDefault(); supabase.auth.signOut(); }}>
      <Wordmark small /><h1>Fără acces</h1>
      <p className="muted" style={{ textAlign: "center" }}>Contul {session.user.email} nu are acces la registrul de platouri.</p>
      <button className="big ghost">Ieși din cont</button></form></div>
  );
  return <Register me={me} />;
}

function Register({ me }: { me: Me }) {
  const editor = me.role === "editor";
  const [orders, setOrders] = useState<PO[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [toast, setToast] = useState<{ m: string; bad?: boolean }>({ m: "" });
  // filtre: stare, zi, plată, produs, livrare/ridicare, sursă, verificare; ordonare
  const [filter, setFilter] = useState<"next" | "done" | "all" | "cancelled">("next");
  const [fDay, setFDay] = useState("");
  const [fPay, setFPay] = useState<"" | "unpaid" | PM>("");
  const [fProd, setFProd] = useState("");
  const [fMode, setFMode] = useState<"" | "livrare" | "ridicare">("");
  const [fSrc, setFSrc] = useState<"" | "app" | "phone">("");
  const [fVer, setFVer] = useState<"" | "yes" | "no">("");
  const [sort, setSort] = useState<"delivery" | "number" | "name" | "total" | "created">("delivery");
  const [q, setQ] = useState("");
  const [printing, setPrinting] = useState<PO[] | null>(null);
  const flash = (m: string, bad = false) => { setToast({ m, bad }); setTimeout(() => setToast({ m: "" }), bad ? 7000 : 3000); };

  const load = useCallback(async () => {
    const { data } = await supabase.rpc("platter_list");
    if (data) {
      setOrders(prev => {
        const list = (data.orders || []) as PO[];
        // plata confirmată între timp: anunț pe ecran
        list.forEach(o => { const was = prev.find(p => p.id === o.id); if (was && was.pay_status !== "paid" && o.pay_status === "paid") flash(`Plata confirmată: #${o.number} ${o.name} · ${lei(Number(o.total))}`); });
        return list;
      });
      setProducts((data.products || []) as Product[]);
    }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  useEffect(() => {
    if (!printing) return;
    const t = setTimeout(() => { window.print(); setPrinting(null); }, 150);
    return () => clearTimeout(t);
  }, [printing]);

  const t0 = today(), t1 = today(1);
  const active = orders.filter(o => !o.cancelled);
  const tomorrow = active.filter(o => o.delivery_date === t1);
  const todays = active.filter(o => o.delivery_date === t0);
  const isPickup = (o: PO) => /ridicare/i.test(`${o.address} ${o.delivery_time} ${o.note}`);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = orders.filter(o =>
      (filter === "cancelled" ? o.cancelled : !o.cancelled) &&
      (filter !== "next" || !o.delivered_at) &&
      (filter !== "done" || !!o.delivered_at) &&
      (!fDay || o.delivery_date === fDay) &&
      (!fPay || (fPay === "unpaid" ? !settled(o) : o.pay_method === fPay)) &&
      (!fProd || o.lines.some(l => pkey(l.name) === fProd)) &&
      (!fMode || (fMode === "ridicare") === isPickup(o)) &&
      (!fSrc || (fSrc === "app") === !!o.order_no) &&
      (!fVer || (fVer === "yes") === !!o.verified_at) &&
      (!s || `${o.number} ${o.name} ${o.phone} ${o.email || ""} ${o.address} ${o.dispatcher} ${o.lines.map(l => l.name).join(" ")}`.toLowerCase().includes(s)));
    const by: Record<typeof sort, (a: PO, b: PO) => number> = {
      delivery: (a, b) => (a.delivery_date + a.delivery_time).localeCompare(b.delivery_date + b.delivery_time) || a.number - b.number,
      number: (a, b) => a.number - b.number,
      name: (a, b) => a.name.localeCompare(b.name, "ro"),
      total: (a, b) => Number(b.total) - Number(a.total),
      created: (a, b) => b.created_at.localeCompare(a.created_at),
    };
    return list.sort(by[sort]);
  }, [orders, filter, q, fDay, fPay, fProd, fMode, fSrc, fVer, sort]);
  // zilele de livrare (comenzi active), cu numărul de comenzi
  const days = useMemo(() => Object.entries(orders.filter(o => !o.cancelled).reduce((m, o) => { m[o.delivery_date] = (m[o.delivery_date] || 0) + 1; return m; }, {} as Record<string, number>))
    .sort((a, b) => a[0].localeCompare(b[0])), [orders]);
  // grupele de produse, în ordinea din listă (platoul întâi), cu un nume scurt
  const label = useMemo(() => {
    const m: Record<string, string> = { signature: "Platou Festiv Signature Lyra" };
    [...products.map(p => p.name), ...orders.flatMap(o => o.lines.map(l => l.name))].forEach(n => { const k = pkey(n); if (!m[k]) m[k] = baseName(n); });
    return m;
  }, [orders, products]);
  const rank = useCallback((k: string) => { const i = products.findIndex(p => pkey(p.name) === k); return i < 0 ? 99 : i; }, [products]);
  const byGroup = useCallback((list: PO[]) => Object.entries(list.reduce((m, o) => { o.lines.forEach(l => { const k = pkey(l.name); m[k] = (m[k] || 0) + l.qty; }); return m; }, {} as Record<string, number>))
    .sort((a, b) => rank(a[0]) - rank(b[0]) || label[a[0]].localeCompare(label[b[0]], "ro")).map(([k, q]) => [k, label[k], q] as const), [label, rank]);
  const sortLines = (lines: Line[]) => [...lines].sort((a, b) => rank(pkey(a.name)) - rank(pkey(b.name)));
  const allProducts = useMemo(() => byGroup(orders), [orders, byGroup]);
  // produsele din comenzile afișate (câte platouri, câte ciorbe…)
  const shownByProduct = byGroup(shown.filter(o => !o.cancelled));
  const shownWine = shown.filter(o => !o.cancelled).reduce((a, o) => a + wineOf(o.lines), 0);
  const anyFilter = !!(fDay || fPay || fProd || fMode || fSrc || fVer || q);
  const resetFilters = () => { setFDay(""); setFPay(""); setFProd(""); setFMode(""); setFSrc(""); setFVer(""); setQ(""); };
  const dayLbl = (d: string) => d === t0 ? "Azi" : d === t1 ? "Mâine" : `${dayName(d).slice(0, 3)} ${dmy(d).slice(0, 5)}`;
  const sum = (list: PO[]) => ({ n: list.length, qty: list.reduce((a, o) => a + o.qty, 0), total: list.reduce((a, o) => a + Number(o.total), 0), paid: list.filter(o => o.pay_status === "paid" && o.pay_method !== "protocol").reduce((a, o) => a + Number(o.total), 0),
    proto: list.filter(o => o.pay_method === "protocol" && !o.cancelled).reduce((a, o) => a + Number(o.total), 0),
    due: list.filter(o => !settled(o) && !o.cancelled).reduce((a, o) => a + Number(o.total), 0),
    by: (m: PM) => list.filter(o => o.pay_status === "paid" && (o.pay_method || "online") === m).reduce((a, o) => a + Number(o.total), 0),
    // cash și card includ și părțile din plățile cash + card
    tips: list.filter(o => !o.cancelled).reduce((a, o) => a + Number(o.tip || 0), 0),
    part: (k: "pay_cash" | "pay_card") => list.filter(o => o.pay_status === "paid" && o.pay_method === "mixt").reduce((a, o) => a + Number(o[k] || 0), 0) });
  const tot = sum(shown);
  // evidența livrărilor: câte au plecat și câte mai sunt (toate comenzile active)
  const left = active.filter(o => !o.delivered_at), gone = active.filter(o => !!o.delivered_at);
  const qtyOf = (l: PO[]) => l.reduce((a, o) => a + o.qty, 0);
  const leftByProduct = byGroup(left);
  async function deliver(o: PO, done: boolean) {
    if (!done && !window.confirm(`Scoți „livrat” de la #${o.number} (${o.name})?`)) return;
    const { error } = await supabase.rpc("platter_deliver", { p_id: o.id, p_done: done });
    if (error) flash(error.message, true); else { flash(done ? `#${o.number} ${o.name}: livrat ✓` : `#${o.number} nu mai e marcată livrată.`); load(); }
  }

  const dTotal = draft ? draft.lines.reduce((a, l) => a + (l.name.trim() ? num(l.qty) * num(l.price) : 0), 0) : 0;
  const dQty = draft ? draft.lines.reduce((a, l) => a + (l.name.trim() ? num(l.qty) : 0), 0) : 0;
  const editing = draft?.id ? orders.find(o => o.id === draft.id) : undefined;
  const splitDiff = draft?.pay_method === "mixt" ? Math.round((dTotal - num(draft.pay_cash) - num(draft.pay_card)) * 100) / 100 : 0;

  async function save(thenPay = false, thenPaid = false) {
    if (!draft) return;
    const changedDate = !draft.id || orders.find(o => o.id === draft.id)?.delivery_date !== draft.delivery_date;
    const warn = termWarnings(draft.delivery_date, changedDate);
    if (warn.length && !window.confirm(warn.join("\n") + "\n\nSalvez totuși comanda?")) return;
    setBusy(true); setErr("");
    const { data, error } = await supabase.rpc("platter_save", { p: { ...draft, pay_cash: draft.pay_method === "mixt" && draft.pay_cash.trim() ? num(draft.pay_cash) : null,
      pay_card: draft.pay_method === "mixt" && draft.pay_card.trim() ? num(draft.pay_card) : null,
      gift_code: draft.pay_method === "giftcard" ? draft.gift_code.trim() || null : null, tip: draft.pay_method === "online" ? 0 : num(draft.tip), lines: draft.lines.map(l => ({ name: l.name, qty: num(l.qty), price: num(l.price) })) } });
    if (error) { setBusy(false); setErr(error.message); return; }
    const o = data as PO;
    if (thenPaid) {
      const r = await supabase.rpc("platter_mark_manual", { p_id: o.id, p_paid: true });
      if (r.error) { setBusy(false); setErr(`Comanda #${o.number} e salvată, dar nu s-a bifat achitată: ${r.error.message}`); setDraft({ ...draft, id: o.id }); load(); return; }
      flash(`#${o.number} salvată și achitată (${PM_SHORT[o.pay_method]}).`);
    } else if (thenPay) {
      const r = await supabase.rpc("platter_send_pay", { p_id: o.id });
      if (r.error) { setBusy(false); setErr(`Comanda #${o.number} e salvată, dar emailul nu s-a trimis: ${r.error.message}`); setDraft({ ...draft, id: o.id }); load(); return; }
      flash(`#${o.number} salvată · cererea de plată trimisă la ${o.email}`);
    } else flash(`Comanda #${o.number} a fost salvată.`);
    setBusy(false); setDraft(null); load();
  }
  async function sendPay(o: PO) {
    if (o.pay_status === "sent" && !window.confirm(`Cererea de plată a fost deja trimisă (${at(o.pay_sent_at)}). O trimit din nou la ${o.email}?`)) return;
    const { error } = await supabase.rpc("platter_send_pay", { p_id: o.id });
    if (error) flash(error.message, true); else { flash(`Cererea de plată a fost trimisă la ${o.email}.`); load(); }
  }
  async function markPaid(o: PO, paid: boolean) {
    const q = (paid ? `Confirmi că ai primit ${lei(Number(o.total))} (${o.pay_method === "mixt" ? splitTxt(o) : o.pay_method === "giftcard" && o.gift_code ? `card cadou ${o.gift_code}` : PM_SHORT[o.pay_method]}) pentru #${o.number} (${o.name})?` : `Scoți bifa „achitat” de la #${o.number}?`);
    if (!window.confirm(q)) return;
    const { error } = await supabase.rpc("platter_mark_manual", { p_id: o.id, p_paid: paid });
    if (error) flash(error.message, true); else { flash(paid ? `#${o.number} bifată achitată.` : `#${o.number} nu mai e bifată achitată.`); load(); }
  }
  async function verify(o: PO) {
    const { error } = await supabase.rpc("platter_verify", { p_id: o.id, p_ok: !o.verified_at });
    if (error) flash(error.message, true); else load();
  }
  async function cancel(o: PO) {
    if (!o.cancelled && !window.confirm(`Anulezi comanda #${o.number} (${o.name})?`)) return;
    const { error } = await supabase.rpc("platter_cancel", { p_id: o.id, p_cancel: !o.cancelled });
    if (error) flash(error.message, true); else { flash(o.cancelled ? "Comanda a fost reactivată." : "Comanda a fost anulată."); setDraft(null); load(); }
  }
  const edit = (o: PO) => { setErr(""); setDraft({ id: o.id, name: o.name, phone: o.phone, address: o.address, email: o.email || "", dispatcher: o.dispatcher, order_date: o.order_date, delivery_date: o.delivery_date, delivery_time: o.delivery_time, note: o.note, pay_method: o.pay_method || "online",
    pay_cash: o.pay_cash != null ? String(o.pay_cash) : "", pay_card: o.pay_card != null ? String(o.pay_card) : "",
    gift_code: o.gift_code || "", tip: Number(o.tip) ? String(o.tip) : "", lines: o.lines.map(l => ({ name: l.name, qty: String(l.qty), price: String(l.price) })) }); };
  const setLine = (i: number, k: "name" | "qty" | "price", v: string) => {
    if (!draft) return;
    const lines = draft.lines.map((l, j) => j !== i ? l : { ...l, [k]: v });
    // produs din listă: prețul se completează singur
    if (k === "name") { const p = products.find(x => x.name.toLowerCase() === v.trim().toLowerCase()); if (p && !draft.lines[i].price) lines[i].price = String(p.price); }
    setDraft({ ...draft, lines });
  };
  const paidLocked = editing?.pay_status === "paid";

  return (
    <div className="pl">
      <header className="pl-top no-print">
        <Wordmark small /><div className="pl-title"><b>Registru platouri</b><small>Sărbători · {me.name}{editor ? "" : " · verificare"}</small></div>
        <span style={{ flex: 1 }} />
        <button className="rbtn" onClick={() => setPrinting(shown)}>Printează lista</button>
        <button className="rbtn" onClick={() => supabase.auth.signOut()}><Icon name="logout" size={15} />Ieși</button>
      </header>

      <main className="pl-main no-print">
        {(tomorrow.length > 0 || todays.length > 0) && <div className="pl-alerts">
          {tomorrow.length > 0 && <Due group={byGroup} title={`Mâine, ${dayName(t1)} ${dmy(t1)}, se predau`} list={tomorrow} hot onOpen={edit} canEdit={editor} onPrint={l => setPrinting(l)} />}
          {todays.length > 0 && <Due group={byGroup} title={`Azi, ${dmy(t0)}, de predat`} list={todays} onOpen={edit} canEdit={editor} onPrint={l => setPrinting(l)} />}
        </div>}

        {active.length > 0 && <section className="pl-deliv">
          <div className="pl-deliv-top">
            <div><small>LIVRATE</small><b className="num">{gone.length}<i> / {active.length}</i></b><span>{qtyOf(gone)} bucăți au plecat</span></div>
            <div className="hot"><small>DE LIVRAT</small><b className="num">{left.length}</b><span>{qtyOf(left)} bucăți rămase</span></div>
            <div className="pl-deliv-bar"><i style={{ width: `${active.length ? Math.round(gone.length / active.length * 100) : 0}%` }} /></div>
          </div>
          {leftByProduct.length > 0 && <p className="pl-need">Rămase: {leftByProduct.map(([, n, q]) => `${q}× ${n}`).join(" · ")}</p>}
        </section>}

        <div className="pl-bar">
          {editor && <button className="pl-new" onClick={() => { setErr(""); setDraft(empty()); }}>+ Comandă nouă</button>}
          <div className="pl-filters">{([["next", `De livrat (${left.length})`], ["done", `Livrate (${gone.length})`], ["all", "Toate"], ["cancelled", "Anulate"]] as const).map(([k, l]) =>
            <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}</div>
          <input className="pl-search" placeholder="Caută nume, telefon, produs…" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <div className="pl-days"><span className="pl-flbl">Ziua livrării</span>
          <button aria-pressed={!fDay} onClick={() => setFDay("")}>Toate zilele</button>
          {days.map(([d, n]) => <button key={d} aria-pressed={fDay === d} className={d < t0 ? "past" : ""} onClick={() => setFDay(fDay === d ? "" : d)}>{dayLbl(d)}<em>{n}</em></button>)}
          <input type="date" value={fDay} onChange={e => setFDay(e.target.value)} aria-label="Alege ziua" />
        </div>
        <div className="pl-selects">
          <label><span>Plată</span><select value={fPay} onChange={e => setFPay(e.target.value as typeof fPay)}>
            <option value="">Toate</option><option value="unpaid">Neachitate</option>{PM_PICK.map(m => <option key={m} value={m}>{PM_LABEL[m]}</option>)}</select></label>
          <label><span>Produs</span><select value={fProd} onChange={e => setFProd(e.target.value)}>
            <option value="">Toate produsele</option>{allProducts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <label><span>Predare</span><select value={fMode} onChange={e => setFMode(e.target.value as typeof fMode)}>
            <option value="">Livrare și ridicare</option><option value="livrare">Doar livrare</option><option value="ridicare">Doar ridicare</option></select></label>
          <label><span>Sursă</span><select value={fSrc} onChange={e => setFSrc(e.target.value as typeof fSrc)}>
            <option value="">Telefon și aplicație</option><option value="phone">Telefon / recepție</option><option value="app">Din aplicație</option></select></label>
          <label><span>Verificare</span><select value={fVer} onChange={e => setFVer(e.target.value as typeof fVer)}>
            <option value="">Toate</option><option value="no">Neverificate</option><option value="yes">Verificate</option></select></label>
          <label><span>Ordonează după</span><select value={sort} onChange={e => setSort(e.target.value as typeof sort)}>
            <option value="delivery">Data și ora livrării</option><option value="number">Număr comandă</option><option value="name">Nume client</option>
            <option value="total">Total (mare → mic)</option><option value="created">Cele mai noi</option></select></label>
          {anyFilter && <button className="pl-reset" onClick={resetFilters}>Șterge filtrele</button>}
        </div>
        <div className="pl-sum"><span><b>{tot.n}</b> comenzi</span><span><b>{tot.qty}</b> bucăți</span><span>Total <b>{lei(tot.total)}</b></span>
          <span>Încasat <b>{lei(tot.paid)}</b> (online {lei(tot.by("online"))} · cash {lei(tot.by("cash") + tot.part("pay_cash"))} · card {lei(tot.by("card") + tot.part("pay_card"))}{tot.by("giftcard") > 0 ? ` · card cadou ${lei(tot.by("giftcard"))}` : ""})</span>
          {tot.due > 0 && <span className="pl-due-sum">De încasat <b>{lei(tot.due)}</b></span>}{tot.proto > 0 && <span>Protocol <b>{lei(tot.proto)}</b></span>}{tot.tips > 0 && <span className="pl-tips-sum">Tips <b>{lei(tot.tips)}</b></span>}</div>
        {shownByProduct.length > 0 && <div className="pl-prodsum">{shownByProduct.map(([k, n, q]) => <button key={k} aria-pressed={fProd === k} onClick={() => setFProd(fProd === k ? "" : k)}><b className="num">{q}×</b>{n}</button>)}
          {shownWine > 0 && <span className="pl-wine-chip"><b className="num">{shownWine}×</b>vin din partea casei</span>}</div>}

        <div className="pl-table">
          <div className="pl-row pl-head"><span>Nr</span><span>Client</span><span>Livrare</span><span>Ce a comandat</span><span className="r">Buc</span><span className="r">Total</span><span>Plată</span><span>Verificat</span><span /></div>
          {shown.length === 0 && <p className="muted" style={{ padding: 20 }}>Nicio comandă aici.</p>}
          {shown.map(o => <div key={o.id} className={`pl-row ${o.cancelled ? "off" : ""} ${o.delivered_at ? "gone" : ""}`}>
            <span className="num"><b>#{o.number}</b><small>{dmy(o.order_date)}</small>{o.order_no && <small className="pl-app">din aplicație #{o.order_no}</small>}</span>
            <span><b>{o.name}</b><small><a href={`tel:${o.phone.replace(/\s/g, "")}`}>{o.phone}</a>{o.address ? ` · ${o.address}` : ""}</small>{o.email && <small>{o.email}</small>}</span>
            <span><b>{dmy(o.delivery_date)}</b><small>{dayName(o.delivery_date)}{o.delivery_time ? ` · ${o.delivery_time}` : ""}</small></span>
            <span className="pl-items">{sortLines(o.lines).map((l, i) => <small key={i}>{l.qty}× {l.name} · {lei(l.price)}</small>)}{wineOf(o.lines) > 0 && <small className="pl-wine-s">+ {wineOf(o.lines)}× vin din partea casei</small>}{o.dispatcher && <small className="muted">dispecer: {o.dispatcher}</small>}{o.note && <small className="muted">„{o.note}”</small>}</span>
            <span className="r num">{o.qty}</span>
            <span className="r num"><b>{lei(Number(o.total))}</b>{Number(o.tip) > 0 && <small className="pl-tip">+ tips {lei(Number(o.tip))}</small>}</span>
            <span><PayTag o={o} /></span>
            <span><button className={`pl-ver ${o.verified_at ? "on" : ""}`} onClick={() => verify(o)} title={o.verified_at ? `Verificat de ${o.verified_by}, ${at(o.verified_at)}` : "Marchează verificat"}>
              <Icon name="check" size={16} />{o.verified_at ? o.verified_by || "Verificat" : "Verifică"}</button></span>
            <span className="pl-acts">
              {!o.cancelled && (o.delivered_at
                ? <span className="pl-gone" title={o.delivered_by ? `de ${o.delivered_by}` : ""}>✓ Livrat {at(o.delivered_at)}{editor && <button onClick={() => deliver(o, false)} aria-label="Anulează livrarea">×</button>}</span>
                : editor && <button className="deliver" onClick={() => deliver(o, true)}><Icon name="bike" size={14} />Livrat</button>)}
              {editor && !o.cancelled && <button onClick={() => edit(o)}>Editează</button>}
              {editor && !o.cancelled && o.pay_status !== "paid" && o.pay_method !== "online" && o.pay_method !== "protocol" && <button className="paid" onClick={() => markPaid(o, true)}><Icon name="check" size={14} />Bifează achitat</button>}
              {editor && !o.cancelled && o.pay_status !== "paid" && o.pay_method === "online" && <button className="pay" disabled={!o.email} title={o.email ? "" : "Lipsește emailul clientului"} onClick={() => sendPay(o)}><Icon name="send" size={14} />{o.pay_status === "sent" ? "Retrimite plata" : "Cere plata"}</button>}
              <button onClick={() => setPrinting([o])}>Print</button>
              {editor && o.cancelled && <button onClick={() => cancel(o)}>Reactivează</button>}
            </span>
          </div>)}
        </div>
      </main>

      {draft && <div className="pl-modal no-print" onClick={e => { if (e.target === e.currentTarget) setDraft(null); }}>
        <div className="pl-form">
          <div className="row-btw"><h2>{draft.id ? `Comanda #${editing?.number}` : "Comandă nouă"}</h2><button className="rbtn" onClick={() => setDraft(null)}>Închide</button></div>
          {editing && <p className="muted" style={{ margin: "0 0 6px" }}><PayTag o={editing} /> {editing.verified_at ? ` · verificat de ${editing.verified_by}` : ""}</p>}
          <div className="pl-grid">
            <label className="fl"><span>Nume *</span><input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
            <label className="fl"><span>Telefon *</span><input inputMode="tel" value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} /></label>
            <label className="fl wide"><span>Adresa</span><input value={draft.address} onChange={e => setDraft({ ...draft, address: e.target.value })} /></label>
            <label className="fl"><span>Email{draft.pay_method === "online" ? " (obligatoriu pentru plata online)" : ""}</span><input type="email" inputMode="email" value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} /></label>
            <label className="fl"><span>Dispecer</span><input value={draft.dispatcher} onChange={e => setDraft({ ...draft, dispatcher: e.target.value })} /></label>
            <label className="fl"><span>Data comenzii</span><input type="date" value={draft.order_date} onChange={e => setDraft({ ...draft, order_date: e.target.value })} /></label>
            <label className="fl"><span>Data livrării *</span><input type="date" value={draft.delivery_date} onChange={e => setDraft({ ...draft, delivery_date: e.target.value })} /></label>
            <label className="fl"><span>Ora livrării</span><input type="time" value={draft.delivery_time} onChange={e => setDraft({ ...draft, delivery_time: e.target.value })} /></label>
          </div>
          <div className="pl-quick">
            <button aria-pressed={draft.delivery_date === XMAS} onClick={() => setDraft({ ...draft, delivery_date: XMAS })}><b>Crăciun</b><small>livrare 24 dec. · comenzi până pe 22</small></button>
            <button aria-pressed={draft.delivery_date === NYE} onClick={() => setDraft({ ...draft, delivery_date: NYE })}><b>Revelion</b><small>livrare 31 dec. · comenzi până pe 29</small></button>
          </div>
          {termWarnings(draft.delivery_date, !draft.id || editing?.delivery_date !== draft.delivery_date).map(w => <p key={w} className="pl-warn">{w}</p>)}
          <p className="cp-lbl" style={{ marginTop: 14 }}>Ce a comandat</p>
          {!paidLocked && products.length > 0 && <div className="pl-prods">{products.map(p => <button key={p.id} onClick={() => {
            const i = draft.lines.findIndex(l => l.name.trim().toLowerCase() === p.name.toLowerCase());
            const lines = i >= 0 ? draft.lines.map((l, j) => j === i ? { ...l, qty: String(num(l.qty) + 1) } : l)
              : [...draft.lines.filter(l => l.name.trim()), { name: p.name, qty: "1", price: String(p.price) }];
            setDraft({ ...draft, lines: lines.length ? lines : [{ name: "", qty: "1", price: "" }] });
          }}><b>+ {p.name}</b><small>{lei(p.price)}</small></button>)}</div>}
          {paidLocked && <p className="muted" style={{ fontSize: 13, margin: "0 0 8px" }}>Comanda e plătită: produsele și prețurile nu se mai pot schimba.</p>}
          <datalist id="pl-products">{products.map(p => <option key={p.id} value={p.name}>{lei(p.price)}</option>)}</datalist>
          <div className="pl-lines">
            <div className="pl-line pl-lhead"><span>Produs</span><span>Nr bucăți</span><span>Preț / buc (lei)</span><span className="r">Total</span><span /></div>
            {draft.lines.map((l, i) => <div key={i} className="pl-line">
              <input list="pl-products" placeholder="Alege sau scrie produsul" value={l.name} disabled={paidLocked} onChange={e => setLine(i, "name", e.target.value)} />
              <input inputMode="numeric" value={l.qty} disabled={paidLocked} onChange={e => setLine(i, "qty", e.target.value.replace(/\D/g, "").slice(0, 4))} />
              <input inputMode="decimal" value={l.price} disabled={paidLocked} onChange={e => setLine(i, "price", e.target.value.replace(/[^\d.,]/g, ""))} />
              <span className="r num">{lei(num(l.qty) * num(l.price))}</span>
              {!paidLocked && draft.lines.length > 1 ? <button className="x" aria-label="Șterge rândul" onClick={() => setDraft({ ...draft, lines: draft.lines.filter((_, j) => j !== i) })}>×</button> : <span />}
            </div>)}
            {!paidLocked && <button className="rbtn" onClick={() => setDraft({ ...draft, lines: [...draft.lines, { name: "", qty: "1", price: "" }] })}>+ Încă un produs</button>}
          </div>
          <p className="cp-lbl" style={{ marginTop: 14 }}>Plata</p>
          <div className="pl-pm">{PM_PICK.map(m => <button key={m} aria-pressed={draft.pay_method === m} disabled={paidLocked && draft.pay_method !== m}
            onClick={() => setDraft({ ...draft, pay_method: m, ...(m === "mixt" && !draft.pay_cash && !draft.pay_card ? { pay_cash: "", pay_card: String(dTotal || "") } : {}) })}><b>{PM_LABEL[m]}</b><small>{PM_HINT[m]}</small></button>)}</div>
          {draft.pay_method === "giftcard" && <label className="fl pl-tipin"><span>Codul cardului cadou (opțional)</span><input value={draft.gift_code} placeholder="LYRA-XXXX-XXXX"
            onChange={e => setDraft({ ...draft, gift_code: e.target.value })} /></label>}
          {draft.pay_method !== "online" && <label className="fl pl-tipin"><span>Tips (lei, opțional)</span><input inputMode="decimal" value={draft.tip} placeholder="0"
            onChange={e => setDraft({ ...draft, tip: e.target.value.replace(/[^\d.,]/g, "").slice(0, 8) })} /></label>}
          {draft.pay_method === "tichete" && <p className="pl-warn">Comandă veche cu tichete de vacanță. Poți alege altă metodă de plată de mai sus.</p>}
          {draft.pay_method === "mixt" && <div className="pl-split">
            <label className="fl"><span>Cash (lei)</span><input inputMode="decimal" value={draft.pay_cash} disabled={paidLocked} placeholder="0"
              onChange={e => { const v = e.target.value.replace(/[^\d.,]/g, ""); setDraft({ ...draft, pay_cash: v, pay_card: v ? String(Math.max(0, Math.round((dTotal - num(v)) * 100) / 100)) : draft.pay_card }); }} /></label>
            <span className="pl-plus">+</span>
            <label className="fl"><span>Card (lei)</span><input inputMode="decimal" value={draft.pay_card} disabled={paidLocked} placeholder="0"
              onChange={e => { const v = e.target.value.replace(/[^\d.,]/g, ""); setDraft({ ...draft, pay_card: v, pay_cash: v ? String(Math.max(0, Math.round((dTotal - num(v)) * 100) / 100)) : draft.pay_cash }); }} /></label>
            <span className={`pl-splitok ${splitDiff ? "bad" : ""}`}>{splitDiff ? `${splitDiff > 0 ? "Mai lipsesc" : "Sunt în plus"} ${lei(Math.abs(splitDiff))}` : `= ${lei(dTotal)} ✓`}</span>
          </div>}
          <label className="fl wide" style={{ marginTop: 10 }}><span>Mențiuni</span><input value={draft.note} onChange={e => setDraft({ ...draft, note: e.target.value })} /></label>
          {draft && wineOf(draft.lines) > 0 && <p className="pl-wine">+ {wineOf(draft.lines)} {wineOf(draft.lines) === 1 ? "sticlă" : "sticle"} de vin din partea casei (câte una la fiecare Platou Festiv)</p>}
          <div className="pl-total"><span>{dQty} bucăți</span><b>Total {lei(dTotal)}</b></div>
          {err && <p className="err">{err}</p>}
          <div className="pl-fbtns">
            {editing && <button className="rbtn danger" onClick={() => cancel(editing)}>Anulează comanda</button>}
            <span style={{ flex: 1 }} />
            <button className="rbtn" disabled={busy} onClick={() => save(false)}>Salvează</button>
            {editing && editing.pay_status === "paid" && editing.pay_method !== "online" && <button className="rbtn" onClick={() => markPaid(editing, false)}>Scoate bifa „achitat”</button>}
            {!paidLocked && draft.pay_method === "online" && <button className="pl-new" disabled={busy || !draft.email.trim()} title={draft.email.trim() ? "" : "Completează emailul clientului"} onClick={() => save(true)}>
              <Icon name="send" size={16} />Salvează și trimite cererea de plată</button>}
            {!paidLocked && draft.pay_method !== "online" && draft.pay_method !== "protocol" && <button className="pl-new ok" disabled={busy || !!splitDiff} onClick={() => save(false, true)}>
              <Icon name="check" size={16} />{draft.pay_method === "giftcard" ? "Salvează · achitat acum (card cadou)" : <>Salvează · achitat acum ({draft.pay_method === "mixt" ? `${lei(num(draft.pay_cash))} cash + ${lei(num(draft.pay_card))} card` : PM_SHORT[draft.pay_method]})</>}</button>}
          </div>
        </div>
      </div>}

      {printing && <PrintSheet list={printing} />}
      {toast.m && <div className={`toast no-print ${toast.bad ? "bad" : ""}`} role="status">{toast.m}</div>}
    </div>
  );
}

function PayTag({ o }: { o: PO }) {
  const m = (o.pay_method || "online") as PM;
  if (m === "protocol") return <span className="tag blue">Protocol · fără plată</span>;
  if (o.pay_status === "paid") return <span className="tag green" title={o.paid_by ? `bifat de ${o.paid_by}` : ""}>{m === "online" ? "Plătit online" : `Achitat ${m === "mixt" ? splitTxt(o) : m === "giftcard" ? `card cadou${o.gift_code ? ` ${o.gift_code}` : ""}` : PM_SHORT[m]}`} ✓ {at(o.paid_at)}</span>;
  if (m === "online" && o.pay_status === "sent") return <span className="tag gold" title={`trimis de ${o.pay_sent_count} ori`}>Cerere trimisă {at(o.pay_sent_at)}</span>;
  return <span className="tag">{m === "online" ? "Online" : m === "mixt" ? splitTxt(o) : m === "giftcard" ? `Card cadou${o.gift_code ? ` ${o.gift_code}` : ""}` : PM_LABEL[m]} · neachitat</span>;
}

function Due({ group, title, list, hot, onOpen, canEdit, onPrint }: { group: (l: PO[]) => (readonly [string, string, number])[]; title: string; list: PO[]; hot?: boolean; onOpen: (o: PO) => void; canEdit: boolean; onPrint: (l: PO[]) => void }) {
  const done = list.filter(o => !!o.delivered_at).length;
  const qty = list.reduce((a, o) => a + o.qty, 0), wine = list.reduce((a, o) => a + wineOf(o.lines), 0), unpaid = list.filter(o => !settled(o)).length;
  return <section className={`pl-due ${hot ? "hot" : ""}`}>
    <div className="row-btw"><h3><Icon name="bell" size={20} />{title}: {list.length} {list.length === 1 ? "comandă" : "comenzi"} · {qty} bucăți{wine ? ` · ${wine} sticle vin` : ""}{done ? ` · ${done} livrate, ${list.length - done} de livrat` : ""}</h3>
      <button className="rbtn" onClick={() => onPrint(list)}>Printează</button></div>
    <p className="pl-need">{group(list).map(([, n, q]) => `${q}× ${n}`).join(" · ")}</p>
    {unpaid > 0 && <p className="pl-warn">{unpaid} {unpaid === 1 ? "comandă nu e plătită" : "comenzi nu sunt plătite"}</p>}
    <div className="pl-due-list">{[...list].sort((a, b) => a.delivery_time.localeCompare(b.delivery_time)).map(o =>
      <button key={o.id} disabled={!canEdit} onClick={() => onOpen(o)}>
        <b className="num">{o.delivery_time || "—"}</b><span>#{o.number} · {o.name}</span><small>{o.lines.map(l => `${l.qty}× ${l.name}`).join(", ")}{wineOf(o.lines) ? ` + ${wineOf(o.lines)}× vin` : ""}</small>
        <em className={o.delivered_at || settled(o) ? "ok" : "no"}>{o.delivered_at ? "livrat ✓" : o.pay_method === "protocol" ? "protocol" : o.pay_status === "paid" ? "achitat" : o.pay_method === "online" ? "neplătit" : PM_SHORT[o.pay_method]}</em></button>)}</div>
  </section>;
}

function PrintSheet({ list }: { list: PO[] }) {
  return <div className="pl-print">{list.map(o => <div key={o.id} className="pl-ticket">
    <h2>Lyra's Delivery · Platouri #{o.number}{o.cancelled ? " · ANULATĂ" : ""}</h2>
    <table><tbody>
      <tr><th>Nume</th><td>{o.name}</td><th>Telefon</th><td>{o.phone}</td></tr>
      <tr><th>Adresa</th><td colSpan={3}>{o.address || "—"}</td></tr>
      <tr><th>Email</th><td>{o.email || "—"}</td><th>Dispecer</th><td>{o.dispatcher || "—"}</td></tr>
      <tr><th>Data</th><td>{dmy(o.order_date)}</td><th>Data livrare</th><td><b>{dmy(o.delivery_date)} {o.delivery_time}</b> ({dayName(o.delivery_date)})</td></tr>
    </tbody></table>
    <table className="pl-plines"><thead><tr><th>Ce a comandat</th><th>Nr bucăți</th><th>Preț</th><th>Total</th></tr></thead><tbody>
      {o.lines.map((l, i) => <tr key={i}><td>{l.name}</td><td>{l.qty}</td><td>{lei(l.price)}</td><td>{lei(l.qty * l.price)}</td></tr>)}
      {wineOf(o.lines) > 0 && <tr><td>Vin din partea casei (cadou)</td><td>{wineOf(o.lines)}</td><td>0.00 lei</td><td>0.00 lei</td></tr>}
      <tr className="t"><td>Total</td><td>{o.qty}</td><td /><td>{lei(Number(o.total))}</td></tr>
    </tbody></table>
    <p>Plată: <b>{PM_LABEL[o.pay_method || "online"]}{o.pay_method === "mixt" ? ` (${splitTxt(o)})` : o.pay_method === "giftcard" && o.gift_code ? ` (${o.gift_code})` : ""}{Number(o.tip) > 0 ? ` · tips ${lei(Number(o.tip))}` : ""} · {o.pay_status === "paid" ? `ACHITAT (${at(o.paid_at)}${o.paid_by ? `, ${o.paid_by}` : ""})` : o.pay_status === "sent" ? "cerere de plată trimisă, neachitat încă" : "NEACHITAT"}</b>
      {" · "}Verificat: <b>{o.verified_at ? `${o.verified_by} (${at(o.verified_at)})` : "nu"}</b>
      {" · "}Livrat: <b>{o.delivered_at ? `da (${at(o.delivered_at)})` : "nu"}</b></p>
    {o.note && <p>Mențiuni: {o.note}</p>}
  </div>)}</div>;
}

/** pagina clientului: plata integrală din linkul primit pe email */
export function PlatouPlata() {
  const { token } = useParams();
  const [o, setO] = useState<{ number: number; name: string; lines: Line[]; total: number; delivery_date: string; delivery_time: string; pay_status: string; cancelled: boolean } | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const back = new URLSearchParams(location.search).get("plata");
  const load = useCallback(() => supabase.rpc("platter_public", { p_token: token }).then(({ data }) => setO(data || null)), [token]);
  useEffect(() => { document.title = "Plată platouri · Lyra's Delivery"; load(); }, [load]);
  // întors de la plată: confirmarea vine de la Stripe în câteva secunde
  useEffect(() => {
    if (back !== "ok" || !o || o.pay_status === "paid") return;
    const t = setInterval(load, 3000); return () => clearInterval(t);
  }, [back, o, load]);
  async function pay() {
    setBusy(true); setErr("");
    const { data, error } = await supabase.functions.invoke("pay", { body: { platter: token } });
    if (data?.url) { location.href = data.url; return; }
    let msg = (data as { error?: string } | null)?.error || "";
    try { if (!msg && error && "context" in error) msg = (await (error as { context: Response }).context.json()).error; } catch { /* ignore */ }
    setBusy(false); setErr(msg || "Plata nu a putut fi pornită. Încearcă din nou sau sună-ne.");
  }
  if (o === undefined) return <div className="app"><p className="t-sub" style={{ padding: 24, textAlign: "center" }}>Se încarcă…</p></div>;
  if (!o) return <div className="app"><div className="track"><h1 className="t-title">Linkul nu este valid</h1><p className="t-sub">Verifică emailul primit sau sună-ne.</p></div></div>;
  const paid = o.pay_status === "paid";
  return (
    <div className="app">
      <header className="c-head"><div className="c-row"><span className="c-logo"><Wordmark small /><span>PLATOURI #{o.number}</span></span></div></header>
      <div className="track">
        <h1 className="t-title">{paid ? "Plata a fost primită. Mulțumim!" : o.cancelled ? "Comanda a fost anulată" : back === "ok" ? "Se confirmă plata…" : `Bună, ${o.name}!`}</h1>
        <p className="t-sub">Livrare: <b>{dmy(o.delivery_date)}{o.delivery_time ? `, ora ${o.delivery_time}` : ""}</b></p>
        {paid && <span className="paid-tag"><Icon name="check" size={14} />Plătită online cu cardul</span>}
      </div>
      <div className="receipt">
        {o.lines.map((l, i) => <div key={i} className="ln"><div>{l.qty}× {l.name}</div><span className="num">{lei(l.qty * l.price)}</span></div>)}
        {wineOf(o.lines) > 0 && <div className="ln"><div>+ {wineOf(o.lines)}× sticlă de vin din partea casei</div><span className="num">cadou</span></div>}
        <div className="sum"><div className="tot"><span>Total</span><span className="num">{lei(Number(o.total))}</span></div></div>
        {!paid && !o.cancelled && <>
          {back === "anulat" && <p className="t-sub">Plata a fost întreruptă. Poți încerca din nou.</p>}
          <button className="big" disabled={busy} onClick={pay}>{busy ? "Se deschide plata…" : `Plătește ${lei(Number(o.total))} cu cardul`}</button>
          <p className="fine">Plata se face integral, pe pagina securizată Stripe.</p>
          {err && <p className="err">{err}</p>}
        </>}
      </div>
    </div>
  );
}
