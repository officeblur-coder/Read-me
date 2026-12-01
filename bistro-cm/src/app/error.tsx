'use client';
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <main className="grid min-h-dvh place-items-center px-6 text-center"><div><h1 className="font-display text-3xl font-extrabold tracking-tight">Ceva nu a mers</h1><p className="mt-2 text-ink/70">Coșul tău este în siguranță. Încearcă din nou.</p><button onClick={reset} className="btn-primary mt-6">Reîncearcă</button></div></main>;
}
