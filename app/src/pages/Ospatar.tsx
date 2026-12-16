// Aplicația ospătarului (lyrasdelivery.ro/ospatar): scanează cardul cadou, vede soldul și scade consumația.
// Rubrica de carduri (lyrasdelivery.ro/carduri, „desk”): pentru calculatorul cu imprimantă de la recepție — tot ce e în
// tabul „Carduri cadou” din recepție (scanare, încărcare, gestiune) plus emiterea cardului virtual 9:16.
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import Wordmark from "../components/Wordmark";
import Icon from "../components/Icon";
import CardsPanel from "../components/CardsPanel";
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
    return () => { if (l && old) l.href = old; };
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
  if (!ready) return null;
  if (!session) return <Login title={desk ? "Carduri cadou · Recepție" : "Carduri cadou · Ospătar"} />;
  if (me === undefined) return <div className="login"><p className="muted">Se verifică accesul…</p></div>;
  if (!me) return (
    <div className="login"><form onSubmit={e => { e.preventDefault(); supabase.auth.signOut(); }}>
      <Wordmark small /><h1>Fără acces</h1>
      <p className="muted" style={{ textAlign: "center" }}>Contul {session.user.email} nu are acces la cardurile cadou.</p>
      <button className="big ghost">Ieși din cont</button></form></div>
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
        <button className="rbtn" onClick={() => supabase.auth.signOut()}><Icon name="logout" size={15} />Ieși</button></header>
      <main className="osp-main"><CardsPanel mode={me.role === "reception" ? "reception" : "waiter"} /></main>
    </div>
  );
}
