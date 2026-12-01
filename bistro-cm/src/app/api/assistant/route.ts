import { NextResponse } from 'next/server';
import { rulesAssistant, type AssistantProvider } from '@/lib/engine';
import { publicSettings } from '@/lib/server/db';

/** Punct unic de extensie pentru asistent. Astăzi răspunde motorul pe reguli.
 *  Pentru un model AI: implementează AssistantProvider (de ex. un apel către un LLM cu meniul
 *  drept context și cu `products` restrâns la ID-uri reale) și selectează-l aici după o variabilă de mediu. */
const provider: AssistantProvider = rulesAssistant;
export async function POST(req: Request) {
  const { q, seed } = await req.json().catch(() => ({}));
  const r = await provider.reply(String(q ?? '').slice(0, 300), publicSettings(), Number(seed) || 0);
  return NextResponse.json({ ...r, products: r.products.map((p) => p.id), bundle: r.bundle && { ...r.bundle, items: r.bundle.items.map((i) => ({ id: i.product.id, qty: i.qty })) } });
}
