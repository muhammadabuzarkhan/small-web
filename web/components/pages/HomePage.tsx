'use client';

import { ago } from '@/lib/format';
import type { DirectoryEntry, Person } from '@/lib/types';
import { Address, PageShell, SearchBox } from './common';

interface Props {
  directory: DirectoryEntry[];
  person: Person | undefined;
  onOpen: (address: string) => void;
  onSearch: (q: string) => void;
  onEdit: (address: string) => void;
  onPublish: () => void;
}

export function HomePage({ directory, person, onOpen, onSearch, onEdit, onPublish }: Props) {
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
