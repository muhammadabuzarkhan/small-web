'use client';

import type { Person } from '@/lib/types';

// A few calm colours; each person always gets the same one.
const COLOURS = ['bg-teal-600', 'bg-amber-600', 'bg-rose-600', 'bg-indigo-600', 'bg-emerald-700', 'bg-sky-700'];

export function colourFor(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLOURS[h % COLOURS.length];
}

export function Avatar({ person, size = 'sm' }: { person: Pick<Person, 'id' | 'name'>; size?: 'sm' | 'lg' }) {
  // first and last name, so "Bram de Vries" is BV
  const words = person.name.trim().split(/\s+/);
  const initials = (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
  const dims = size === 'lg' ? 'h-12 w-12 text-base' : 'h-7 w-7 text-xs';
  return (
    <span
      aria-hidden
      className={`${colourFor(person.id)} ${dims} inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white`}
    >
      {initials}
    </span>
  );
}

/** The small one in the toolbar. */
export function PersonPicker({
  people,
  current,
  onChoose,
}: {
  people: Person[];
  current: string | null;
  onChoose: (id: string) => void;
}) {
  const person = people.find((p) => p.id === current);
  return (
    <label className="flex items-center gap-2 text-sm text-stone-700">
      {person && <Avatar person={person} />}
      <span className="sr-only">Browsing as</span>
      <select
        className="max-w-40 rounded-md border border-stone-300 bg-white px-2 py-1 text-sm"
        value={current ?? ''}
        onChange={(e) => onChoose(e.target.value)}
      >
        {!person && <option value="">Who are you?</option>}
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The big one, shown before anyone has been picked in this browser. */
export function ChoosePerson({
  people,
  error,
  onChoose,
}: {
  people: Person[];
  error: string | null;
  onChoose: (id: string) => void;
}) {
  return (
    <div className="flex flex-1 items-center justify-center bg-stone-100 p-8">
      <div className="w-full max-w-2xl">
        <h1 className="font-serif text-3xl text-stone-900">Who&rsquo;s browsing?</h1>
        <p className="mt-2 text-stone-600">
          There are no passwords on the small web. Pick yourself and your history comes with you.
        </p>
        {error && <p className="mt-6 rounded-md bg-rose-50 p-3 text-rose-800">{error}</p>}
        <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {people.map((p) => (
            <li key={p.id}>
              <button
                className="flex w-full items-center gap-3 rounded-xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-teal-600 hover:shadow"
                onClick={() => onChoose(p.id)}
              >
                <Avatar person={p} size="lg" />
                <span>
                  <span className="block font-medium text-stone-900">{p.name}</span>
                  <span className="block text-sm text-stone-500">
                    {p.sites === 0 ? 'Reader' : p.sites === 1 ? '1 site' : `${p.sites} sites`}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
