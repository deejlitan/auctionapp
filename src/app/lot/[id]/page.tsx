'use client';

import useSWR from 'swr';
import Link from 'next/link';
import { useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Countdown } from '@/components/Countdown';
import { BidPanel } from '@/components/BidPanel';
import type { Lot, Bid } from '@/lib/sheets';

const fetcher = (url: string) => fetch(url, { cache: 'no-store' }).then((r) => r.json());

export default function LotPage({ params }: { params: { id: string } }) {
  const id = decodeURIComponent(params.id);
  const { data, error, isLoading, mutate } = useSWR<{ lot: Lot; bids: Bid[] }>(
    `/api/lots/${encodeURIComponent(id)}`,
    fetcher,
    { revalidateOnFocus: false, refreshInterval: 5000 },
  );

  if (error) {
    return (
      <main className="min-h-screen bg-bg">
        <AppBar />
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-12 text-danger text-sm">
          Could not load this asset. {String(error)}
        </div>
      </main>
    );
  }

  if (isLoading || !data) {
    return (
      <main className="min-h-screen bg-bg">
        <AppBar />
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-12 text-text-muted text-sm">
          Loading asset details…
        </div>
      </main>
    );
  }

  const { lot, bids } = data;
  const hasIssues = lot.issues && lot.issues.trim().length > 0;

  return (
    <main className="min-h-screen bg-bg">
      <AppBar />
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Asset Auction', href: '/' },
          { label: lot.id },
        ]}
      />

      <article className="max-w-7xl mx-auto px-4 md:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
        {/* Gallery */}
        <section className="lg:col-span-7">
          <Gallery photos={lot.photos} title={lot.specification} />
        </section>

        {/* Details + bidding */}
        <section className="lg:col-span-5 flex flex-col gap-5">
          <header>
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className="mono text-[11px] text-text-muted bg-surface border border-border rounded px-2 py-0.5">
                {lot.id}
              </span>
              {hasIssues ? (
                <span className="mono text-[11px] text-warning bg-warning/10 border border-warning/30 rounded px-2 py-0.5">
                  ⚠ Has remarks
                </span>
              ) : (
                <span className="mono text-[11px] text-success bg-success/10 border border-success/30 rounded px-2 py-0.5">
                  ✓ No remarks
                </span>
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold text-text tracking-tight leading-tight">
              {lot.specification || 'Untitled asset'}
            </h1>
            <p className="text-sm text-text-muted mt-1">
              Listed by the asset administrator · last updated{' '}
              {new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </header>

          {/* Live bidding panel */}
          <BidPanel lot={lot} onPlaced={() => mutate()} />

          {/* Spec sheet */}
          <div className="rounded-lg border border-border bg-bg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border bg-surface">
              <h2 className="text-sm font-semibold text-text">Asset Details</h2>
            </div>
            <dl className="divide-y divide-border">
              <Row label="Asset Tag" value={<span className="mono">{lot.id}</span>} />
              <Row label="Serial No." value={<span className="mono">{lot.serial || '—'}</span>} />
              <Row label="Specification" value={lot.specification || '—'} />
              <Row
                label="Remarks"
                value={
                  hasIssues ? (
                    <span className="text-warning whitespace-pre-line">{lot.issues}</span>
                  ) : (
                    <span className="text-text-muted">None</span>
                  )
                }
              />
              <Row
                label="Notes"
                value={
                  lot.remarks ? (
                    <span className="whitespace-pre-line">{lot.remarks}</span>
                  ) : (
                    <span className="text-text-faint italic">—</span>
                  )
                }
              />
            </dl>
          </div>

          {/* Bid history */}
          <div className="rounded-lg border border-border bg-bg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border bg-surface flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text">Bid History</h2>
              <span className="text-xs text-text-muted">{bids.length} bids</span>
            </div>
            <BidLedger bids={bids} />
          </div>
        </section>
      </article>

      <div className="border-t border-border mt-12">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-4 flex items-center justify-between flex-wrap gap-2">
          <Link href="/" className="text-sm text-brand hover:underline">
            ← Back to all assets
          </Link>
          <div className="text-xs text-text-faint">Refreshes every 5 seconds</div>
        </div>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-3 px-4 py-2.5 text-sm">
      <dt className="text-text-muted col-span-1">{label}</dt>
      <dd className="text-text col-span-2 break-words">{value}</dd>
    </div>
  );
}

function Gallery({ photos, title }: { photos: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const safePhotos = photos?.length ? photos : [];

  return (
    <div>
      <div className="relative aspect-[4/3] rounded-lg border border-border bg-surface overflow-hidden">
        {safePhotos[active] ? (
          <img
            src={safePhotos[active]}
            alt={title}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-text-faint">
            No photograph available
          </div>
        )}

        {/* Photo counter */}
        {safePhotos.length > 0 && (
          <div className="absolute bottom-2 right-2 mono text-[11px] text-white bg-text/80 rounded px-2 py-0.5">
            {active + 1} / {safePhotos.length}
          </div>
        )}

        {/* Prev/Next arrows */}
        {safePhotos.length > 1 && (
          <>
            <button
              aria-label="Previous photo"
              onClick={() =>
                setActive((a) => (a - 1 + safePhotos.length) % safePhotos.length)
              }
              className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-bg/90 border border-border flex items-center justify-center hover:bg-bg shadow-card"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              aria-label="Next photo"
              onClick={() => setActive((a) => (a + 1) % safePhotos.length)}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-bg/90 border border-border flex items-center justify-center hover:bg-bg shadow-card"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </>
        )}
      </div>

      {/* Thumbnail strip */}
      {safePhotos.length > 1 && (
        <div className="grid grid-cols-6 gap-2 mt-3">
          {safePhotos.slice(0, 6).map((p, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              className={`relative aspect-square rounded border overflow-hidden transition-all ${
                i === active
                  ? 'border-brand ring-2 ring-brand/30'
                  : 'border-border hover:border-border-strong'
              }`}
              aria-label={`Show photo ${i + 1}`}
            >
              <img src={p} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BidLedger({ bids }: { bids: Bid[] }) {
  if (!bids.length) {
    return (
      <div className="px-4 py-6 text-center text-sm text-text-muted">
        No bids yet. Be the first to place one.
      </div>
    );
  }
  return (
    <ol className="divide-y divide-border">
      {bids.map((b, i) => {
        const isLeading = i === 0;
        return (
          <li
            key={`${b.at}-${i}`}
            className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm ${
              isLeading ? 'bg-brand-tint/40' : ''
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="mono text-[11px] text-text-faint w-6">
                #{String(bids.length - i).padStart(2, '0')}
              </span>
              <span
                className={`truncate ${isLeading ? 'font-semibold text-text' : 'text-text'}`}
              >
                {b.bidderName}
              </span>
              {isLeading && (
                <span className="mono text-[10px] text-brand bg-bg border border-brand/40 px-1.5 py-0.5 rounded">
                  Leading
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-3 shrink-0">
              <span className="mono text-[11px] text-text-faint">
                {new Date(b.at).toLocaleTimeString('en-GB', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              <span className="plate font-semibold text-text">
                ₱{b.amount.toLocaleString()}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
