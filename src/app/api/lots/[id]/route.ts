import { NextResponse } from 'next/server';
import { getLot, listBids } from '@/lib/sheets';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const [lot, bids] = await Promise.all([getLot(params.id), listBids(params.id)]);
    if (!lot) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ lot, bids }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
