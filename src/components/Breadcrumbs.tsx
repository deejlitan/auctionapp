import Link from 'next/link';
import { Fragment } from 'react';

type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="bg-surface border-b border-border">
      <ol className="max-w-7xl mx-auto px-4 md:px-8 py-2.5 flex items-center gap-2 text-sm text-text-muted overflow-x-auto whitespace-nowrap">
        {items.map((c, i) => {
          const isLast = i === items.length - 1;
          return (
            <Fragment key={i}>
              {c.href && !isLast ? (
                <Link href={c.href} className="text-brand hover:underline">
                  {c.label}
                </Link>
              ) : (
                <span className={isLast ? 'text-text font-medium' : ''}>{c.label}</span>
              )}
              {!isLast && <span className="text-text-faint">›</span>}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
