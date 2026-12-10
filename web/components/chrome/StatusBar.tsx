'use client';

import { isAddress, normalizeAddress } from '@/lib/address';

/** What a link points at, said plainly. */
export function describeLink(href: string): string {
  const address = normalizeAddress(href);
  if (isAddress(address)) return href.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return `${href} (outside the small web)`;
  return `${href} (not an address)`;
}

/**
 * Bottom-left strip like an old browser's: where a link goes while you hover
 * it, what's loading otherwise. Hidden when there's nothing to say.
 */
export function StatusBar({ hover, loading }: { hover: string | null; loading: string | null }) {
  const text = hover ? describeLink(hover) : loading ? `Loading ${loading}…` : null;
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed bottom-0 left-0 z-20 max-w-[60%] truncate rounded-tr-md border-t border-r border-stone-300 bg-stone-50/95 px-3 py-1 font-mono text-xs text-stone-700 transition-opacity ${text ? 'opacity-100' : 'opacity-0'}`}
    >
      {text ?? ' '}
    </div>
  );
}
