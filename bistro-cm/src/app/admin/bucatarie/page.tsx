import type { Metadata } from 'next';
import KitchenScreen from '@/components/admin/KitchenScreen';

export const metadata: Metadata = { title: 'Bucătărie' };

export default function KitchenPage() {
  return <KitchenScreen />;
}
