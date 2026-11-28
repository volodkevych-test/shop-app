import { notFound } from 'next/navigation';
import { ProductDetail } from '@/components/ProductDetail';
import { serverApiClient } from '@/lib/server-api';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await serverApiClient().getProduct(id);
  if (!product) {
    notFound();
  }
  return <ProductDetail product={product} />;
}
