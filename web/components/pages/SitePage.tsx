'use client';

import type { Page } from '@/lib/types';
import { SiteFrame } from '../frame/SiteFrame';

interface Props {
  entryId: string;
  page: Page;
  fragment?: string;
  scroll?: number;
  onLink: (href: string) => void;
  onHover: (href: string | null) => void;
  onScroll: (y: number) => void;
  onLatest: () => void;
}

export function SitePage({ entryId, page, fragment, scroll, onLink, onHover, onScroll, onLatest }: Props) {
  const older = page.rev < page.latestRev;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {older && (
        // You came back to the page you left; the author has moved on since.
        <div className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-sm text-amber-900">
          <span>
            This is revision {page.rev}, the one you were reading. {page.author.name} has published
            revision {page.latestRev} since.
          </span>
          <button className="font-medium underline underline-offset-2" onClick={onLatest}>
            Show the latest
          </button>
        </div>
      )}
      <SiteFrame
        frameKey={`${entryId}:${page.rev}`}
        html={page.html}
        title={page.title}
        scroll={scroll}
        fragment={fragment}
        className="min-h-0 w-full flex-1 border-0 bg-white"
        onNavigate={onLink}
        onHover={onHover}
        onScroll={onScroll}
      />
    </div>
  );
}
