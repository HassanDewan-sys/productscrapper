import { NextRequest, NextResponse } from 'next/server';
import { scrapeProduct } from '@/lib/scraper';

export const runtime = 'nodejs';
// Some platforms support this (Vercel "maxDuration"):
export const maxDuration = 60 * 60 * 5; // 5 hours

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const url = body?.url as string | undefined;

    if (!url) {
      return NextResponse.json(
        { error: 'Missing "url" in request body' },
        { status: 400 },
      );
    }

    const product = await scrapeProduct(url);

    return NextResponse.json({ product });
  } catch (err: any) {
    console.error('Scrape error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to scrape product' },
      { status: 500 },
    );
  }
}