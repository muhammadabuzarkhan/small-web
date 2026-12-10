'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { resolveLink } from '@/lib/address';
import type { BrowserApi } from '@/lib/navigation/useBrowser';
import { SitePage } from './pages/SitePage';

/**
 * The browser's own pages scroll in a plain div. Its scroll position is
 * saved into the entry's snapshot and put back when the entry is shown again.
 */
function Scroller({
  entryId,
  scroll,
  remember,
  children,
}: {
  entryId: string;
  scroll?: number;
  remember: BrowserApi['remember'];
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = scroll ?? 0;
    // only when we arrive, not every time the snapshot changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryId]);

  return (
    <div
      ref={ref}
      className="min-h-0 flex-1 overflow-y-auto bg-stone-50"
      onScroll={(e) => {
        const y = Math.round(e.currentTarget.scrollTop);
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => remember(entryId, { scroll: y }), 120);
      }}
    >
      {children}
    </div>
  );
}

export function Viewport({ browser, onHover }: { browser: BrowserApi; onHover: (href: string | null) => void }) {
  const { entry, content, snapshot, navigate, remember, reload } = browser;
  if (!entry || !content) {
    return <div className="flex-1 bg-stone-50" />;
  }

  if (content.kind === 'site') {
    return (
      <SitePage
        entryId={entry.id}
        page={content.page}
        fragment={content.fragment}
        scroll={snapshot.scroll}
        onLink={(href) => void navigate(resolveLink(href), 'link')}
        onHover={onHover}
        onScroll={(y) => remember(entry.id, { scroll: y })}
        onLatest={() => void reload()}
      />
    );
  }

  return (
    <Scroller key={entry.id} entryId={entry.id} scroll={snapshot.scroll} remember={remember}>
      <div className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="font-serif text-3xl text-stone-900">{content.kind}</h1>
      </div>
    </Scroller>
  );
}
