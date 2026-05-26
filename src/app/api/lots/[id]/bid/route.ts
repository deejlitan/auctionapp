import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { placeBid } from '@/lib/sheets';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }

  let body: { amount?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: 'Invalid bid amount' }, { status: 400 });
  }

  try {
    const result = await placeBid({
      lotId: params.id,
      amount,
      bidderEmail: session.user.email,
      bidderName: session.user.name || session.user.email.split('@')[0],
    });
    if (!result.accepted) {
      return NextResponse.json({ error: result.reason || 'Bid rejected', lot: result.lot }, { status: 409 });
    }
    return NextResponse.json({ lot: result.lot });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
