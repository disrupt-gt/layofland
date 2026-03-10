import type { Metadata } from 'next';
import { VenturesList } from './ventures-list';

export const metadata: Metadata = {
  title: 'Ventures | LOTL Speed Dashboard',
};

export default function VenturesPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Ventures</h1>
      <VenturesList />
    </div>
  );
}
