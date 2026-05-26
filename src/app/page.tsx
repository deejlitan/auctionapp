'use client';

import useSWR from 'swr';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { Lot } from '@/lib/sheets';
import { Countdown } from '@/components/Countdown';

const fetcher = (url: string) => fetch(url, { cache: 'no-store' }).then((r) => r.json());

type Filter = 'all' | 'active' | 'ended';

export default function HomePage() {
  const { data, error, isLoading, mutate, isValidating } = useSWR<{ lots: Lot[] }>(
    '/api/lots',
    fetcher,
    { revalidateOnFocus: false, refreshInterval: 30000 },
  );
  const [justRefreshed, setJustRefreshed] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const handleRefresh = async () => {
    await mutate();
    setJustRefreshed(true);
    setTimeout(() => setJustRefreshed(false), 1500);
  };

  const allLots = data?.lots ?? [];

  const lots = useMemo(() => {
    const now = Date.now();
    return allLots
      .filter((l) => {
        const ended = new Date(l.endsAt).getTime() <= now;
        if (filter === 'active' && ended) return false;
        if (filter === 'ended' && !ended) return false;
        if (!query) return true;
        const q = query.toLowerCase();
        return (
          l.id.toLowerCase().includes(q) ||
          l.serial.toLowerCase().includes(q) ||
          l.specification.toLowerCase().includes(q)
        );
      });
  }, [allLots, filter, query]);

  const activeCount = allLots.filter((l) => new Date(l.endsAt).getTime() > Date.now()).length;
  const endedCount = allLots.length - activeCount;

  return (
    <main className="min-h-screen bg-bg">
      <AppBar />
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Asset Auction' }]} />

      <section className="max-w-7xl mx-auto px-4 md:px-8 py-6">
        {/* Page title row */}
        <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
          <div>
            <h1 className="text-2xl font-semibold text-text tracking-tight">
              Available Assets
            </h1>
            <p className="text-sm text-text-muted mt-1">
              {allLots.length} {allLots.length === 1 ? 'asset' : 'assets'} listed ·{' '}
              <span className="text-success">{activeCount} active</span> · {endedCount} closed
            </p>
          </div>

          <button
            onClick={handleRefresh}
            disabled={isValidating}
            className="inline-flex items-center gap-2 border border-border bg-bg hover:bg-surface text-text text-sm font-medium px-3.5 py-2 rounded-md transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            aria-label="Refresh listings"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`w-4 h-4 text-brand ${isValidating ? 'spinning' : ''}`}
            >
              <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
            <span>{justRefreshed ? 'Updated' : isValidating ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-3 flex-wrap mb-6">
          <div className="inline-flex border border-border rounded-md overflow-hidden bg-bg">
            {(['all', 'active', 'ended'] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3.5 py-1.5 text-sm capitalize transition-colors ${
                  filter === f
                    ? 'bg-brand text-white'
                    : 'text-text-muted hover:bg-surface'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[200px] max-w-md">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-faint"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="text"
              placeholder="Search asset tag, serial, or specification…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-border rounded-md bg-bg focus:border-brand focus:ring-0"
            />
          </div>
        </div>

        {error && (
          <div className="border border-danger/30 bg-danger/5 text-danger rounded-md p-4 text-sm">
            Could not load assets. {String(error)}
          </div>
        )}

        {isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="rounded-lg border border-border bg-surface/50 aspect-[3/4] animate-pulse"
              />
            ))}
          </div>
        )}

        {!isLoading && lots.length === 0 && !error && (
          <div className="text-center py-20 text-text-muted">
            <p className="text-base">No assets match your filters.</p>
            <p className="text-sm text-text-faint mt-1">Try clearing the search or switching filter.</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {lots.map((lot, idx) => (
            <LotCard key={lot.id} lot={lot} index={idx} />
          ))}
        </div>
      </section>

      <footer className="border-t border-border mt-12">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-5 flex items-center justify-between text-xs text-text-faint flex-wrap gap-2">
          <div>© {new Date().getFullYear()} Internal Asset Auction</div>
          <div>For employee use only · All sales final</div>
        </div>
      </footer>
    </main>
  );
}

function LotCard({ lot, index }: { lot: Lot; index: number }) {
  const hasIssues = lot.issues && lot.issues.trim().length > 0;
  const photo = lot.photos?.[0];
  const ended = new Date(lot.endsAt).getTime() <= Date.now();
  const current = lot.currentBid > 0 ? lot.currentBid : lot.startingPrice;

  return (
    <Link
      href={`/lot/${encodeURIComponent(lot.id)}`}
      className="group block fade-up"
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
    >
      <article className="rounded-lg border border-border bg-bg overflow-hidden hover:border-brand hover:shadow-card transition-all">
        {/* Image */}
        <div className="relative aspect-[4/3] bg-surface overflow-hidden">
          {photo ? (
            <img
              src={photo}
              alt={lot.specification}
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-text-faint text-sm">
              No photo
            </div>
          )}

          {/* Status pill */}
          <div className="absolute top-2 left-2">
            {ended ? (
              <span className="bg-text-muted/95 text-white text-[11px] font-medium px-2 py-0.5 rounded">
                Closed
              </span>
            ) : (
              <span className="bg-success/95 text-white text-[11px] font-medium px-2 py-0.5 rounded inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-white live-dot" />
                Active
              </span>
            )}
          </div>

          {!ended && (
            <div className="absolute top-2 right-2 bg-bg/95 border border-border rounded px-1.5 py-0.5">
              <Countdown to={lot.endsAt} compact />
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-4">
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <span className="mono text-[11px] text-text-faint uppercase tracking-wide">
              {lot.id}
            </span>
            {hasIssues && (
              <span className="mono text-[10px] text-warning bg-warning/10 border border-warning/30 px-1.5 py-0.5 rounded">
                Has remarks
              </span>
            )}
          </div>

          <h3 className="text-[15px] font-semibold text-text leading-snug line-clamp-2 mb-1">
            {lot.specification || 'Untitled asset'}
          </h3>

          <div className="mono text-[11px] text-text-muted mb-3">
            SN: {lot.serial || '—'}
          </div>

          <div className="flex items-end justify-between pt-3 border-t border-border">
            <div>
              <div className="text-[11px] text-text-faint mb-0.5">
                {lot.currentBid > 0 ? 'Current bid' : 'Starting price'}
              </div>
              <div className="plate text-lg font-semibold text-text">
                ₱{current.toLocaleString()}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-text-faint mb-0.5">Bids</div>
              <div className="plate text-base font-medium text-text-muted">
                {lot.bidCount ?? 0}
              </div>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
