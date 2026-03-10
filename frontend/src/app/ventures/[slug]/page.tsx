import type { Metadata } from 'next';
import { VentureDetail } from './venture-detail';

interface VentureDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: VentureDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `${slug} | Ventures | LOTL Speed Dashboard`,
  };
}

export default async function VentureDetailPage({
  params,
}: VentureDetailPageProps) {
  const { slug } = await params;

  return <VentureDetail slug={slug} />;
}
