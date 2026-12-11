'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { HOME, targetToString, type Target } from '@/lib/address';
import { api } from '@/lib/api';
import { useBrowser } from '@/lib/navigation/useBrowser';
import type { DirectoryEntry, Person } from '@/lib/types';
import { AddressBar, type AddressBarHandle } from './chrome/AddressBar';
import { ChoosePerson, PersonPicker } from './chrome/PersonPicker';
import { StatusBar } from './chrome/StatusBar';
import { Toolbar } from './chrome/Toolbar';
import { Viewport } from './Viewport';

export function Browser() {
  const browser = useBrowser();
  const { status, content, entry, error, pending, person, navigate, stop } = browser;

  const [people, setPeople] = useState<Person[]>([]);
  const [peopleError, setPeopleError] = useState<string | null>(null);
  const [directory, setDirectory] = useState<DirectoryEntry[]>([]);
  const [hover, setHover] = useState<{ entryId: string; href: string } | null>(null);
  const addressBar = useRef<AddressBarHandle>(null);

  // People and the directory of sites are fetched when the browser opens and
  // again after a publish. Home has its own copy of the directory, so that
  // one wins while it's on screen.
  const refresh = useCallback(() => {
    api
      .people()
      .then((list) => {
        setPeople(list);
        setPeopleError(null);
      })
      .catch(() => setPeopleError("Can't reach the small web. Is the API running on port 4000?"));
    api
      .directory()
      .then(setDirectory)
      .catch(() => {});
  }, []);
  useEffect(refresh, [refresh]);

  const onPublished = useCallback(
    (address: string) => {
      refresh();
      void navigate({ kind: 'site', address }, 'typed');
    },
    [refresh, navigate],
  );

  // A hovered link belongs to the page it was on, so it's kept with that
  // page's entry id and simply ignored once another entry is showing.
  const hovered = hover && hover.entryId === entry?.id ? hover.href : null;
  const onHover = useCallback(
    (href: string | null) => setHover(entry && href ? { entryId: entry.id, href } : null),
    [entry],
  );
  const suggestions = content?.kind === 'home' ? content.directory : directory;

  const go = useCallback((target: Target) => void navigate(target, 'typed'), [navigate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        addressBar.current?.focus();
      } else if (e.key === 'Escape' && status === 'loading') {
        stop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status, stop]);

  if (status === 'choosing') {
    return <ChoosePerson people={people} error={peopleError} onChoose={browser.choosePerson} />;
  }

  const loading = status === 'loading' || status === 'booting';

  return (
    <div className="flex h-dvh flex-col bg-stone-100">
      <header className="relative z-10 border-b border-stone-300 bg-stone-100">
        <Toolbar
          canGoBack={browser.canGoBack}
          canGoForward={browser.canGoForward}
          loading={status === 'loading'}
          onBack={browser.back}
          onForward={browser.forward}
          onReload={() => void browser.reload()}
          onStop={browser.stop}
          onHome={() => go(HOME)}
        >
          <AddressBar ref={addressBar} location={browser.location} directory={suggestions} onGo={go} />
          <nav className="hidden items-center gap-3 text-sm text-stone-600 md:flex">
            <button className="hover:text-stone-900" onClick={() => go({ kind: 'history' })}>
              History
            </button>
            <button className="hover:text-stone-900" onClick={() => go({ kind: 'publish' })}>
              Publish
            </button>
          </nav>
          <PersonPicker people={people} current={person} onChoose={browser.choosePerson} />
        </Toolbar>
        {/* thin progress line while something loads */}
        <div
          className={`absolute inset-x-0 bottom-[-1px] h-0.5 origin-left bg-teal-600 transition-transform duration-700 ${loading ? 'scale-x-75' : 'scale-x-0'}`}
        />
      </header>

      {status === 'error' && (
        <div role="alert" className="flex items-center gap-3 border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-900">
          <span>{error}</span>
          <button className="font-medium underline underline-offset-2" onClick={() => void browser.reload()}>
            Try again
          </button>
        </div>
      )}

      <main className="flex min-h-0 flex-1 flex-col">
        <Viewport
          browser={browser}
          directory={directory}
          people={people}
          onHover={onHover}
          onPublished={onPublished}
        />
      </main>

      <StatusBar hover={hovered} loading={status === 'loading' && pending ? targetToString(pending) : null} />
    </div>
  );
}
