'use client';

import { useEffect, useRef, useState } from 'react';
import { api, isAbort } from '@/lib/api';
import { groupHistory, timeOf, VIA_LABEL } from '@/lib/format';
import type { Snapshot } from '@/lib/navigation/snapshots';
import type { HistoryItem } from '@/lib/types';
import { PageShell } from './common';

interface Props {
  entryId: string;
  person: string;
  personName: string;
  items: HistoryItem[];
  next: string | null;
  remember: (entryId: string, change: Partial<Snapshot>) => void;
  onOpen: (address: string) => void;
}

export function HistoryPage({ entryId, person, personName, items: first, next: firstNext, remember, onOpen }: Props) {
  const [items, setItems] = useState(first);
  const [next, setNext] = useState(firstNext);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const inflight = useRef<AbortController | null>(null);

  // Load the next page when the bottom comes into view. Every page loaded is
  // saved with this entry, so coming back shows the same rows at the same
  // scroll position rather than starting over from the top.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !next || error) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || inflight.current) return;
        const ctrl = new AbortController();
        inflight.current = ctrl;
        setLoading(true);
        api
          .history(person, next, ctrl.signal)
          .then((page) => {
            const all = [...items, ...page.items];
            setItems(all);
            setNext(page.next);
            remember(entryId, { view: { kind: 'history', items: all, next: page.next } });
          })
          .catch((e) => {
            if (!isAbort(e)) setError("Couldn't load older visits.");
          })
          .finally(() => {
            if (inflight.current === ctrl) inflight.current = null;
            setLoading(false);
          });
      },
      { rootMargin: '400px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [next, error, items, person, entryId, remember]);

  useEffect(() => () => inflight.current?.abort(), []);

  const groups = groupHistory(items);

  return (
    <PageShell
      title="History"
      subtitle={`Everywhere ${personName} has been, newest first. Pick any row to go back there.`}
    >
      {items.length === 0 ? (
        <p className="text-stone-600">Nothing yet. Every page visited shows up here.</p>
      ) : (
        <>
          {/* jump to an hour */}
          <nav aria-label="Jump to" className="sticky top-0 z-10 -mx-6 flex gap-2 overflow-x-auto bg-stone-50/95 px-6 py-2 backdrop-blur">
            {groups.map((g) => (
              <button
                key={g.key}
                className="shrink-0 rounded-full border border-stone-300 bg-white px-3 py-0.5 text-xs text-stone-700 hover:border-teal-700"
                onClick={() => document.getElementById(`h-${g.key}`)?.scrollIntoView({ behavior: 'smooth' })}
              >
                {g.label}
              </button>
            ))}
            {next && <span className="shrink-0 px-2 py-0.5 text-xs text-stone-400">older below…</span>}
          </nav>

          {groups.map((g) => (
            <section key={g.key} id={`h-${g.key}`} className="mt-6 scroll-mt-12">
              <h2 className="text-sm font-semibold text-stone-500">{g.label}</h2>
              <ol className="mt-2 divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
                {g.items.map((item) => (
                  <li key={item.id}>
                    <button
                      className="flex w-full items-center gap-4 px-4 py-2.5 text-left hover:bg-stone-50"
                      onClick={() => onOpen(item.address)}
                    >
                      <time dateTime={item.at} className="w-12 shrink-0 font-mono text-xs text-stone-500">
                        {timeOf(item.at)}
                      </time>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate ${item.found ? 'text-stone-900' : 'text-stone-500 italic'}`}>
                          {item.found ? (item.title ?? item.address) : 'Nowhere'}
                        </span>
                        <span className="block truncate font-mono text-xs text-teal-800">{item.address}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                        {VIA_LABEL[item.via]}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          ))}

          <div ref={sentinel} className="py-6 text-center text-sm text-stone-500">
            {error ? (
              <>
                {error}{' '}
                <button className="text-teal-800 underline" onClick={() => setError(null)}>
                  Try again
                </button>
              </>
            ) : loading ? (
              'Loading older visits…'
            ) : next ? (
              ''
            ) : (
              'That’s the beginning.'
            )}
          </div>
        </>
      )}
    </PageShell>
  );
}
