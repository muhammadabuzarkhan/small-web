'use client';

import type { SearchResult } from '@/lib/types';
import { Address, Highlighted, PageShell, SearchBox } from './common';

export function SearchPage({
  result,
  onOpen,
  onSearch,
}: {
  result: SearchResult;
  onOpen: (address: string) => void;
  onSearch: (q: string) => void;
}) {
  const { query, terms, hits } = result;
  const count = hits.length === 1 ? '1 page' : `${hits.length} pages`;

  return (
    <PageShell
      title={query ? <>Search: &ldquo;{query}&rdquo;</> : 'Search'}
      subtitle={query ? `${count} mention${hits.length === 1 ? 's' : ''} this, best match first.` : 'Every page on the small web, by its words.'}
    >
      {/* keyed so a new search starts with its own words in the box */}
      <SearchBox key={query} initial={query} onSearch={onSearch} autoFocus={!query} />

      {query && hits.length === 0 && (
        <p className="mt-8 text-stone-600">
          Nothing on the small web says that. Try fewer words, or a different one.
        </p>
      )}

      <ol className="mt-8 space-y-6">
        {hits.map((hit) => (
          <li key={hit.address}>
            <button className="group block w-full text-left" onClick={() => onOpen(hit.address)}>
              <Address>{hit.address}</Address>
              <span className="block font-serif text-xl text-stone-900 group-hover:underline">
                <Highlighted text={hit.title} terms={terms} />
              </span>
              <span className="mt-1 block leading-relaxed text-stone-700">
                <Highlighted text={hit.snippet} terms={terms} />
              </span>
              <span className="mt-1 block text-xs text-stone-500">by {hit.author.name}</span>
            </button>
          </li>
        ))}
      </ol>
    </PageShell>
  );
}
