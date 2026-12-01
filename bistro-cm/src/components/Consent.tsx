'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { hasTrackers, loadTrackers } from '@/lib/analytics';
import { useStore } from '@/lib/store';

/** Consimțământ GDPR: nimic opțional nu se încarcă sau nu se salvează înainte de alegere. */
export function Consent() {
  const consent = useStore((s) => s.consent), set = useStore((s) => s.setConsent), hydrated = useStore((s) => s.hydrated), setSheet = useStore((s) => s.setSheet), sheet = useStore((s) => s.sheet), product = useStore((s) => s.productOpen);
  useEffect(() => { if (consent.decided) loadTrackers(consent); }, [consent]);
  const trackers = hasTrackers();
  return (
    <AnimatePresence>
      {hydrated && !consent.decided && !sheet && !product && (
        <motion.div role="region" aria-label="Preferințe de confidențialitate" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ delay: 1.6, type: 'spring', stiffness: 300, damping: 30 }}
          className="glass-strong no-print fixed inset-x-3 bottom-[88px] z-50 mx-auto max-w-md rounded-[1.75rem] p-4 md:bottom-6 md:left-6 md:right-auto md:mx-0">
          <p className="text-[13px] leading-snug text-ink/80">Păstrăm coșul tău pe acest dispozitiv ca să poți comanda. Cu acordul tău, ținem minte și comenzile și favoritele{trackers ? ', și folosim statistici și marketing' : ''}. <a href="/confidentialitate" className="underline">Detalii</a></p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary !min-h-[42px] flex-1 whitespace-nowrap !px-3 text-[13px]" onClick={() => set({ personalization: true, analytics: true, marketing: true })}>Accept</button>
            <button className="btn-ghost !min-h-[42px] flex-1 whitespace-nowrap !px-3 text-[13px]" onClick={() => set({ personalization: false, analytics: false, marketing: false })}>Doar necesare</button>
            <button className="btn-ghost !min-h-[42px] whitespace-nowrap !px-3 text-[13px]" onClick={() => { set({}); setSheet('profile'); }}>Aleg eu</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
