import type { Metadata } from 'next';
import { Tracker } from '@/components/Tracker';
export const metadata: Metadata = { title: 'Comanda ta', robots: { index: false, follow: false } };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string; plata?: string }> }) {
  const { id } = await params; const { t, plata } = await searchParams;
  return <Tracker id={id} token={t ?? ''} pay={plata} />;
}
