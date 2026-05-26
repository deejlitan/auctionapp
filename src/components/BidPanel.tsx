'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSession, signIn } from 'next-auth/react';
import { Countdown } from './Countdown';
import type { Lot } from '@/lib/sheets';

const MIN_INCREMENT = 100;

export function BidPanel({ lot, onPlaced }: { lot: Lot; onPlaced: () => void }) {
  const { data: session, status } = useSession();
  const current = lot.currentBid > 0 ? lot.currentBid : lot.startingPrice;
  const minNext = current + MIN_INCREMENT;
  const [amount, setAmount] = useState<number>(minNext);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    setAmount((prev) => (prev < minNext ? minNext : prev));
  }, [minNext]);

  const ended = useMemo(() => new Date(lot.endsAt).getTime() <= Date.now(), [lot.endsAt]);
  const isLeading =
    session?.user?.email && session.user.email === lot.highBidderEmail;

  async function submit() {
    setMsg(null);
    if (!session?.user) {
      signIn('google');
      return;
    }
    if (amount < minNext) {
      setMsg({ kind: 'err', text: `Bid must be at least ₱${minNext.toLocaleString()}.` });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/lots/${encodeURIComponent(lot.id)}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg({ kind: 'err', text: json.error || 'Bid was not accepted.' });
      } else {
        setMsg({
          kind: 'ok',
          text: `Bid of ₱${amount.toLocaleString()} placed successfully.`,
        });
        setPulse(true);
        setTimeout(() => setPulse(false), 600);
        onPlaced();
      }
    } catch (e) {
      setMsg({ kind: 'err', text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-bg overflow-hidden">
      {/* Header strip */}
      <div className="px-4 py-2.5 border-b border-border bg-surface flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-text">Live Auction</h2>
        {ended ? (
          <span className="mono text-[11px] text-text-muted">Closed</span>
        ) : (
          <Countdown to={lot.endsAt} />
        )}
      </div>

      {/* Body */}
      <div className="p-4 md:p-5">
        {/* Current price */}
        <div className="flex items-end justify-between gap-3 mb-4 flex-wrap">
          <div>
            <div className="text-xs text-text-muted mb-1">
              {lot.currentBid > 0 ? 'Current bid' : 'Starting price'}
            </div>
            <div
              className={`plate text-3xl md:text-4xl font-semibold text-text leading-none ${
                pulse ? 'bid-pulse' : ''
              }`}
            >
              ₱{current.toLocaleString()}
            </div>
            {lot.highBidderName && lot.currentBid > 0 && (
              <div className="text-xs text-text-muted mt-2">
                Leading bidder:{' '}
                <span className="text-text font-medium">{lot.highBidderName}</span>
                {isLeading && <span className="text-brand"> (you)</span>}
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-xs text-text-muted mb-1">Total bids</div>
            <div className="plate text-xl font-semibold text-text">
              {lot.bidCount ?? 0}
            </div>
          </div>
        </div>

        {/* Bid action */}
        {ended ? (
          <div className="text-sm text-text-muted bg-surface border border-border rounded-md p-3 text-center">
            This auction has closed.{' '}
            {lot.highBidderName && (
              <>
                Awarded to{' '}
                <span className="font-medium text-text">{lot.highBidderName}</span>.
              </>
            )}
          </div>
        ) : status === 'loading' ? (
          <div className="text-sm text-text-muted text-center py-3">
            Verifying session…
          </div>
        ) : !session ? (
          <div>
            <p className="text-sm text-text-muted mb-2">
              Sign in with your Google account to place a bid.
            </p>
            <button
              onClick={() => signIn('google')}
              className="w-full inline-flex items-center justify-center gap-2 bg-brand hover:bg-brand-hover text-white font-medium text-sm py-2.5 rounded-md transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M12 11v3.2h5.3c-.2 1.4-1.6 4-5.3 4-3.2 0-5.8-2.7-5.8-6s2.6-6 5.8-6c1.8 0 3 .8 3.7 1.4l2.5-2.4C16.5 3.7 14.5 3 12 3 7 3 3 7 3 12s4 9 9 9c5.2 0 8.6-3.6 8.6-8.8 0-.6 0-1-.1-1.2H12z"
                />
              </svg>
              Sign in to bid
            </button>
          </div>
        ) : (
          <>
            <label className="block text-xs text-text-muted mb-1.5">
              Your bid (minimum ₱{minNext.toLocaleString()})
            </label>
            <div className="flex items-stretch gap-2 mb-3">
              <div className="flex items-center border border-border rounded-md bg-bg flex-1 focus-within:border-brand focus-within:shadow-focus transition-all">
                <span className="plate text-base font-medium text-text-muted pl-3">₱</span>
                <input
                  type="number"
                  min={minNext}
                  step={MIN_INCREMENT}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="plate text-lg font-semibold py-2.5 px-2 w-full bg-transparent focus:outline-none"
                />
              </div>
              <button
                onClick={() => setAmount((a) => Math.max(minNext, a + MIN_INCREMENT))}
                className="border border-border rounded-md px-3 text-sm font-medium text-text-muted hover:bg-surface transition-colors"
                aria-label="Increase bid"
              >
                +{MIN_INCREMENT}
              </button>
            </div>

            <button
              onClick={submit}
              disabled={busy}
              className="w-full bg-brand hover:bg-brand-hover text-white font-medium text-sm py-2.5 rounded-md transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {busy ? 'Placing bid…' : `Place bid of ₱${amount.toLocaleString()}`}
            </button>

            <p className="text-[11px] text-text-faint mt-2 text-center">
              Bids are final. By bidding you agree to internal auction policy.
            </p>

            {msg && (
              <div
                className={`mt-3 text-sm rounded-md border px-3 py-2 ${
                  msg.kind === 'ok'
                    ? 'text-success bg-success/5 border-success/30'
                    : 'text-danger bg-danger/5 border-danger/30'
                }`}
              >
                {msg.text}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
