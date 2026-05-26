'use client';

import { useEffect, useState } from 'react';

function diff(target: number) {
  const ms = Math.max(0, target - Date.now());
  const s = Math.floor(ms / 1000);
  return {
    ended: ms === 0,
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
    totalMs: ms,
  };
}

export function Countdown({ to, compact = false }: { to: string; compact?: boolean }) {
  const target = new Date(to).getTime();
  const [t, setT] = useState(() => diff(target));

  useEffect(() => {
    const id = setInterval(() => setT(diff(target)), 1000);
    return () => clearInterval(id);
  }, [target]);

  if (t.ended) {
    return (
      <span className={`mono text-text-muted ${compact ? 'text-[11px]' : 'text-sm'}`}>
        Closed
      </span>
    );
  }

  const urgent = t.totalMs < 5 * 60 * 1000;
  const warn = t.totalMs < 60 * 60 * 1000;

  if (compact) {
    return (
      <span
        className={`mono text-[11px] font-medium ${
          urgent ? 'text-danger' : warn ? 'text-warning' : 'text-text'
        }`}
      >
        {t.d > 0 ? `${t.d}d ` : ''}
        {String(t.h).padStart(2, '0')}:{String(t.m).padStart(2, '0')}:
        {String(t.s).padStart(2, '0')}
      </span>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <span
        className={`w-1.5 h-1.5 rounded-full live-dot ${
          urgent ? 'bg-danger' : warn ? 'bg-warning' : 'bg-success'
        }`}
      />
      <span
        className={`mono text-sm font-medium ${
          urgent ? 'text-danger' : warn ? 'text-warning' : 'text-text'
        }`}
      >
        {t.d > 0 && `${t.d}d `}
        {String(t.h).padStart(2, '0')}:{String(t.m).padStart(2, '0')}:
        {String(t.s).padStart(2, '0')}
      </span>
    </div>
  );
}
