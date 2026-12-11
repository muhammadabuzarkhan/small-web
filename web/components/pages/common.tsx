'use client';

import { useState, type ReactNode } from 'react';
import { highlight } from '@/lib/format';

export function PageShell({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-6 pt-10 pb-24">
      <h1 className="font-serif text-3xl text-stone-900">{title}</h1>
      {subtitle && <p className="mt-2 text-stone-600">{subtitle}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}

export function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  return (
    <>
      {highlight(text, terms).map((p, i) =>
        p.hit ? (
          <mark key={i} className="rounded-sm bg-amber-200/70 px-0.5 text-inherit">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

export function SearchBox({ initial = '', onSearch, autoFocus }: { initial?: string; onSearch: (q: string) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState(initial);
  return (
    <form
      role="search"
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) onSearch(q.trim());
      }}
    >
      <input
        type="search"
        aria-label="Search the small web"
        className="flex-1 rounded-lg border border-stone-300 bg-white px-4 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
        placeholder="Search every page on the small web"
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => setQ(e.target.value)}
      />
      <button className="rounded-lg bg-teal-700 px-4 py-2 font-medium text-white hover:bg-teal-800">Search</button>
    </form>
  );
}

export function Address({ children }: { children: ReactNode }) {
  return <span className="font-mono text-sm text-teal-800">{children}</span>;
}
