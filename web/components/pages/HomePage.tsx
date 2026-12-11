'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import type { Snapshot } from '@/lib/navigation/snapshots';
import type { DirectoryEntry, Person } from '@/lib/types';
import { Address, PageShell, SearchBox } from './common';

interface Props {
  entryId: string;
  directory: DirectoryEntry[];
  remember: (entryId: string, change: Partial<Snapshot>) => void;
  onDirectory: (directory: DirectoryEntry[]) => void;
  person: Person | undefined;
  onOpen: (address: string) => void;
  onSearch: (q: string) => void;
  onEdit: (address: string) => void;
  onPublish: () => void;
}

export function HomePage({ entryId, directory: saved, remember, onDirectory, person, onOpen, onSearch, onEdit, onPublish }: Props) {
  // Sites are restored exactly as they were left, but home is a list of the
  // whole web, so it shows the saved copy at once (scroll and all) and then
  // quietly catches up with anything published since.
  const [directory, setDirectory] = useState(saved);
  useEffect(() => {
    const ctrl = new AbortController();
    api
      .directory(ctrl.signal)
      .then((fresh) => {
        onDirectory(fresh);
        if (JSON.stringify(fresh) === JSON.stringify(saved)) return;
        setDirectory(fresh);
        remember(entryId, { view: { kind: 'home', directory: fresh } });
      })
      .catch(() => {}); // offline: the saved list is still a fine list
    return () => ctrl.abort();
    // only when this entry is shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryId]);

  const mine = person ? directory.filter((d) => d.author.id === person.id) : [];

  return (
    <PageShell
      title="The small web"
      subtitle={`${directory.length} one-page sites, written by hand. Every address ends in .zz.`}
    >
      <SearchBox onSearch={onSearch} />

      {person && (
        <section className="mt-10">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold tracking-wide text-stone-500 uppercase">Your sites</h2>
            <button className="text-sm font-medium text-teal-800 hover:underline" onClick={onPublish}>
              Publish a new site
            </button>
          </div>
          {mine.length === 0 ? (
            <p className="mt-3 text-stone-600">You haven&rsquo;t published anything yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
              {mine.map((d) => (
                <li key={d.address} className="flex items-center gap-3 px-4 py-3">
                  <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(d.address)}>
                    <span className="block truncate font-medium text-stone-900 hover:underline">{d.title}</span>
                    <Address>{d.address}</Address>
                  </button>
                  <span className="text-xs text-stone-500">revision {d.rev}</span>
                  <button
                    className="rounded-md border border-stone-300 px-3 py-1 text-sm hover:border-teal-700 hover:text-teal-800"
                    onClick={() => onEdit(d.address)}
                  >
                    Edit
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-sm font-semibold tracking-wide text-stone-500 uppercase">Everything</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {directory.map((d) => (
            <li key={d.address}>
              <button
                className="block h-full w-full rounded-lg border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-teal-600 hover:shadow"
                onClick={() => onOpen(d.address)}
              >
                <span className="block font-serif text-lg leading-snug text-stone-900">{d.title}</span>
                <Address>{d.address}</Address>
                <span className="mt-2 block text-xs text-stone-500">
                  {d.author.name} · updated {ago(d.updatedAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}
