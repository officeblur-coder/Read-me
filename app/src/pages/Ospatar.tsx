// Aplicația ospătarului (lyrasdelivery.ro/ospatar): scanează cardul cadou, vede soldul și scade consumația.
// Rubrica de carduri (lyrasdelivery.ro/carduri, „desk”): pentru calculatorul cu imprimantă de la recepție — tot ce e în
// tabul „Carduri cadou” din recepție (scanare, încărcare, gestiune) plus emiterea cardului virtual 9:16.
// Contul de contabilitate (rol „accounting”) vede doar lista cardurilor emise și soldul rămas, cu descărcare.
// Pe telefon, la prima intrare apare „Pune pe ecran” (Android: instalare directă; iPhone: pașii din Safari).
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import Wordmark from "../components/Wordmark";
import Icon from "../components/Icon";
import CardsPanel, { CardsList } from "../components/CardsPanel";
import { InstallSheet, setInstallApp, shouldAutoShow, useInstall } from "../components/InstallApp";
import { Login } from "./Reception";

export default function Ospatar({ desk = false }: { desk?: boolean }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<{ role: string; name: string } | null | undefined>(undefined);
  // adăugat pe ecranul telefonului, deschide direct /carduri sau /ospatar (nu prima pagină a site-ului)
  useEffect(() => {
    const l = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const old = l?.href;
    if (l) l.href = desk ? "/manifest-carduri.webmanifest" : "/manifest-ospatar.webmanifest";
    setInstallApp(desk ? "-carduri" : "-ospatar");
    return () => { if (l && old) l.href = old; setInstallApp(""); };
  }, [desk]);
  useEffect(() => {
    document.title = desk ? "Carduri cadou · Recepție · Lyra" : "Carduri cadou · Lyra";
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) { setMe(undefined); return; }
    supabase.rpc("qr_me").then(({ data }) => setMe(data || null));
  }, [session]);
  // „Pune pe ecran”: singur la prima intrare pe telefon (după „Nu acum” revine peste 30 de zile) + buton în antet
  const inst = useInstall();
  const [sheet, setSheet] = useState(false);
  useEffect(() => { if (!ready) return; const t = setTimeout(() => { if (shouldAutoShow(30)) setSheet(true); }, 1200); return () => clearTimeout(t); }, [ready]);
  const appName = desk ? "Lyra Carduri" : "Lyra Ospătar";
  const install = <>
    {sheet && <InstallSheet name={appName} onClose={() => setSheet(false)} title={`Pune „${appName}” pe ecranul telefonului`}
      text={desk ? "Deschizi cardurile cadou dintr-o atingere, direct pe pagina de carduri." : "Scanezi cardurile cadou dintr-o atingere, fără să cauți linkul."} />}
  </>;
  const installBtn = inst.can && <button className="rbtn" onClick={() => setSheet(true)}>Pune pe ecran</button>;
  if (!ready) return null;
  if (!session) return <>
    <Login title={desk ? "Carduri cadou · Recepție" : "Carduri cadou · Ospătar"} />
    {install}{inst.can && !sheet && <button className="osp-inst" onClick={() => setSheet(true)}>Pune {appName} pe ecran</button>}
  </>;
  if (me === undefined) return <div className="login"><p className="muted">Se verifică accesul…</p></div>;
  if (!me) return (
    <div className="login"><form onSubmit={e => { e.preventDefault(); supabase.auth.signOut(); }}>
      <Wordmark small /><h1>Fără acces</h1>
      <p className="muted" style={{ textAlign: "center" }}>Contul {session.user.email} nu are acces la cardurile cadou.</p>
      <button className="big ghost">Ieși din cont</button></form></div>
  );
  if (me.role === "accounting") return (
    <div className="osp desk">
      <header className="osp-top"><Wordmark small /><div><b>Carduri cadou · contabilitate</b><small>{me.name} · doar vizualizare</small></div>
        {installBtn}<button className="rbtn" onClick={() => supabase.auth.signOut()}><Icon name="logout" size={15} />Ieși</button></header>
      <main className="osp-main"><div className="qc"><CardsList isAdmin={false} readOnly /></div></main>
      {install}
    </div>
  );
  if (desk && me.role !== "reception") return (
    <div className="login"><form onSubmit={e => { e.preventDefault(); supabase.auth.signOut(); }}>
      <Wordmark small /><h1>Doar pentru recepție</h1>
      <p className="muted" style={{ textAlign: "center" }}>Contul {session.user.email} e de ospătar. Ospătarii scanează cardurile din lyrasdelivery.ro/ospatar.</p>
      <button className="big ghost">Ieși din cont</button></form></div>
  );
  return (
    <div className={`osp ${desk ? "desk" : ""}`}>
      <header className="osp-top"><Wordmark small /><div><b>Carduri cadou</b><small>{desk ? `Recepție · ${me.name}` : me.name}</small></div>
        {installBtn}<button className="rbtn" onClick={() => supabase.auth.signOut()}><Icon name="logout" size={15} />Ieși</button></header>
      <main className="osp-main"><CardsPanel mode={me.role === "reception" ? "reception" : "waiter"} /></main>
      {install}
    </div>
  );
}
