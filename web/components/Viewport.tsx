'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { resolveLink } from '@/lib/address';
import type { BrowserApi } from '@/lib/navigation/useBrowser';
import type { DirectoryEntry, Person } from '@/lib/types';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { NowherePage } from './pages/NowherePage';
import { PublishPage } from './pages/PublishPage';
import { SearchPage } from './pages/SearchPage';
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

interface Props {
  browser: BrowserApi;
  directory: DirectoryEntry[];
  people: Person[];
  onHover: (href: string | null) => void;
  onPublished: (address: string) => void;
  onDirectory: (directory: DirectoryEntry[]) => void;
}

export function Viewport({ browser, directory, people, onHover, onPublished, onDirectory }: Props) {
  const { entry, content, snapshot, navigate, remember, reload } = browser;
  if (!entry || !content) {
    return <div className="flex-1 bg-stone-50" />;
  }

  const person = people.find((p) => p.id === entry.person);
  const open = (address: string, via: 'link' | 'search' | 'history') => void navigate({ kind: 'site', address }, via);
  const search = (q: string) => void navigate({ kind: 'search', q }, 'typed');
  const publishAt = (address?: string) => void navigate({ kind: 'publish', address }, 'typed');

  switch (content.kind) {
    case 'site':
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
          canEdit={content.page.author.id === entry.person}
          onEdit={() => publishAt(content.page.address)}
        />
      );

    case 'publish':
      // keyed by entry: a different publish entry is a different draft
      return (
        <PublishPage
          key={entry.id}
          entryId={entry.id}
          person={person}
          address={content.address}
          draft={snapshot.draft}
          directory={directory}
          remember={remember}
          onPublished={onPublished}
        />
      );
  }

  let page: ReactNode;
  switch (content.kind) {
    case 'home':
      page = (
        <HomePage
          key={entry.id}
          entryId={entry.id}
          directory={content.directory}
          remember={remember}
          onDirectory={onDirectory}
          person={person}
          onOpen={(a) => open(a, 'link')}
          onSearch={search}
          onEdit={publishAt}
          onPublish={() => publishAt()}
        />
      );
      break;
    case 'search':
      page = <SearchPage result={content.result} onOpen={(a) => open(a, 'search')} onSearch={search} />;
      break;
    case 'history':
      page = (
        <HistoryPage
          key={entry.id}
          entryId={entry.id}
          person={entry.person}
          personName={person?.name ?? entry.person}
          items={content.items}
          next={content.next}
          remember={remember}
          onOpen={(a) => open(a, 'history')}
        />
      );
      break;
    case 'nowhere':
      page = (
        <NowherePage
          address={content.address}
          reason={content.reason}
          canGoBack={browser.canGoBack}
          onBack={browser.back}
          onPublish={publishAt}
          onSearch={search}
        />
      );
      break;
  }

  return (
    <Scroller key={entry.id} entryId={entry.id} scroll={snapshot.scroll} remember={remember}>
      {page}
    </Scroller>
  );
}
