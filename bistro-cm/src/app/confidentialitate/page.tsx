import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Confidențialitate' };
export default function Page() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <a href="/" className="btn-ghost text-sm">Înapoi la meniu</a>
      <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight">Confidențialitate</h1>
      <div className="mt-6 space-y-5 leading-relaxed text-ink/80">
        <p>Această pagină descrie exact ce face platforma cu datele tale. Textul juridic complet (operatorul de date, temeiuri legale, termene de păstrare, date de contact ale responsabilului) trebuie completat de restaurant înainte de lansare.</p>
        <h2 className="font-display text-xl font-bold text-ink">Ce se păstrează pe dispozitivul tău</h2>
        <ul className="list-disc space-y-1 pl-5"><li><b>Strict necesar:</b> conținutul coșului, tema aleasă și opțiunile de confidențialitate.</li><li><b>Cu acordul tău („Personalizare”):</b> istoricul comenzilor, favoritele și datele de livrare, ca să poți comanda mai repede. Le poți șterge oricând din „Contul meu”.</li></ul>
        <h2 className="font-display text-xl font-bold text-ink">Ce ajunge la restaurant</h2>
        <p>Când trimiți o comandă: numele, telefonul, adresa de livrare (dacă ai ales livrare), produsele și observațiile. Sunt folosite pentru pregătirea și livrarea comenzii și pentru programul de fidelitate asociat numărului tău de telefon.</p>
        <h2 className="font-display text-xl font-bold text-ink">Statistici și marketing</h2>
        <p>Instrumentele de măsurare (Google Analytics, Google Tag Manager, Meta Pixel, TikTok Pixel) se încarcă doar dacă sunt configurate de restaurant și doar după ce ți-ai dat acordul. Mesajele promoționale și mementourile pentru coșuri nefinalizate se trimit numai dacă ai bifat explicit acordul la finalizarea comenzii.</p>
      </div>
    </main>
  );
}
