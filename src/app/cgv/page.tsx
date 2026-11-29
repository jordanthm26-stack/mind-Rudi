import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal-page';

export const metadata: Metadata = { title: 'Conditions générales de vente' };

export default function Page() {
  return <LegalPage title="Conditions générales de vente" />;
}
