import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal-page';

export const metadata: Metadata = { title: 'Politique de confidentialité' };

export default function Page() {
  return <LegalPage title="Politique de confidentialité" />;
}
