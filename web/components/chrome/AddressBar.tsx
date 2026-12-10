'use client';

import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { parseInput, type Target } from '@/lib/address';
import type { DirectoryEntry } from '@/lib/types';

interface Props {
  location: string;
  directory: DirectoryEntry[];
  onGo: (target: Target) => void;
  ref?: Ref<AddressBarHandle>;
}

export interface AddressBarHandle {
  focus: () => void;
}

const BROWSER_PAGES = ['about:home', 'about:history', 'about:publish'];

export function AddressBar({ location, directory, onGo, ref }: Props) {
  const input = useRef<HTMLInputElement>(null);
  // While you're typing, what you typed wins. Otherwise it follows the page.
  const [draft, setDraft] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    focus: () => {
      input.current?.focus();
      input.current?.select();
    },
  }));

  const submit = () => {
    const target = parseInput(draft ?? location);
    if (!target) return;
    setDraft(null);
    input.current?.blur();
    onGo(target);
  };

  return (
    <form
      className="flex-1 min-w-0"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        ref={input}
        aria-label="Address"
        className="w-full rounded-full border border-stone-300 bg-white px-4 py-1.5 font-mono text-sm text-stone-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
        value={draft ?? location}
        list="sw-addresses"
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        placeholder="Type an address like tidepool.zz, or words to search"
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
      />
      <datalist id="sw-addresses">
        {directory.map((d) => (
          <option key={d.address} value={d.address}>
            {d.title}
          </option>
        ))}
        {BROWSER_PAGES.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </form>
  );
}
