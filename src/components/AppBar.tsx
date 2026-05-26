'use client';

import { useSession, signIn, signOut } from 'next-auth/react';
import Link from 'next/link';

export function AppBar() {
  const { data: session, status } = useSession();

  return (
    <header className="sticky top-0 z-30 bg-bg/95 backdrop-blur border-b border-border">
      <div className="max-w-7xl mx-auto px-4 md:px-8 h-14 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="w-7 h-7 rounded bg-brand text-white flex items-center justify-center text-[13px] font-semibold">
            A
          </span>
          <span className="font-semibold text-text tracking-tight text-[15px]">
            Asset Auction
          </span>
          <span className="hidden sm:inline mono text-[11px] text-text-faint border border-border rounded px-1.5 py-0.5 ml-1">
            INTERNAL
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {status === 'loading' ? (
            <div className="mono text-xs text-text-faint">···</div>
          ) : session?.user ? (
            <>
              <div className="flex items-center gap-2.5 pl-2 pr-1 py-1 rounded-full border border-border bg-surface">
                {session.user.image && (
                  <img
                    src={session.user.image}
                    alt=""
                    className="w-6 h-6 rounded-full"
                    referrerPolicy="no-referrer"
                  />
                )}
                <span className="text-sm text-text hidden sm:inline max-w-[160px] truncate">
                  {session.user.name}
                </span>
                <button
                  onClick={() => signOut()}
                  className="text-xs text-text-muted hover:text-danger px-2 py-0.5"
                  title="Sign out"
                >
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={() => signIn('google')}
              className="bg-brand hover:bg-brand-hover text-white text-sm font-medium px-3.5 py-1.5 rounded-md transition-colors"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
