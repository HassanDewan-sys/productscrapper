import { NextRequest, NextResponse } from 'next/server';
import { ScrapedProduct } from '@/types/product';
import { createWooProductFromScraped } from '@/lib/woocommerce';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const product = body?.product as ScrapedProduct | undefined;

    if (!product) {
      return NextResponse.json(
        { error: 'Missing "product" in request body' },
        { status: 400 },
      );
    }

    const created = await createWooProductFromScraped(product);

    return NextResponse.json({ created });
  } catch (err: any) {
    console.error('Woo upload error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to upload to WooCommerce' },
      { status: 500 },
    );
  }
}
