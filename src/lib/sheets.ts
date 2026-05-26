// Talks to the Google Apps Script web app deployed by the user.
// All sheet reads/writes funnel through one HTTPS endpoint.

const SCRIPT_URL = process.env.GAS_WEBAPP_URL!;
const SHARED_SECRET = process.env.GAS_SHARED_SECRET || '';

export type Lot = {
  id: string;            // Asset Tag (primary key)
  serial: string;        // Serial No.
  specification: string; // Specification
  issues: string;        // Remarks (condition — e.g. Broken LCD)
  remarks: string;       // Notes (e.g. current owner, IT notes)
  photos: string[];      // Photos (comma-separated URLs in sheet -> array)
  startingPrice: number;
  currentBid: number;
  highBidderEmail: string;
  highBidderName: string;
  endsAt: string;        // ISO timestamp
  bidCount: number;
};

export type Bid = {
  lotId: string;
  amount: number;
  bidderEmail: string;
  bidderName: string;
  at: string;
};

type GasResponse<T> = { ok: true; data: T } | { ok: false; error: string };

async function callGas<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  if (!SCRIPT_URL) throw new Error('GAS_WEBAPP_URL not configured');

  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // text/plain avoids CORS preflight
    body: JSON.stringify({ action, secret: SHARED_SECRET, ...payload }),
    cache: 'no-store',
  });

  if (!res.ok) throw new Error(`Apps Script HTTP ${res.status}`);
  const json = (await res.json()) as GasResponse<T>;
  if (!json.ok) throw new Error(json.error || 'Apps Script error');
  return json.data;
}

export async function listLots(): Promise<Lot[]> {
  return callGas<Lot[]>('listLots');
}

export async function getLot(id: string): Promise<Lot | null> {
  return callGas<Lot | null>('getLot', { id });
}

export async function placeBid(input: {
  lotId: string;
  amount: number;
  bidderEmail: string;
  bidderName: string;
}): Promise<{ lot: Lot; accepted: boolean; reason?: string }> {
  return callGas<{ lot: Lot; accepted: boolean; reason?: string }>('placeBid', input);
}

export async function listBids(lotId: string): Promise<Bid[]> {
  return callGas<Bid[]>('listBids', { lotId });
}
