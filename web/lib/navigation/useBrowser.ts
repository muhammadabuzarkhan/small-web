'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { targetToString, type Target } from '../address';
import { api, isAbort } from '../api';
import type { Via } from '../types';
import { entryFromState, fromUrl, sameTarget, stateFor, urlFor, type Entry } from './entry';
import { loadContent, toSaved, type Content } from './load';
import { Session, sessionStorageKV } from './session';
import { snapshots, type SavedView, type Snapshot } from './snapshots';

// How a navigation plays out:
//
//   navigate()  -> "loading": the address bar shows where we're going, the old
//                  page stays put. Nothing is in the history yet.
//               -> content arrives -> pushState, show it, record the visit.
//               -> a newer navigate()/back/forward before that? This one is
//                  aborted and never makes it into the history.
//
//   back/forward -> the browser has already moved (popstate), so the entry
//                   is committed straight away; we rebuild what it showed from
//                   its snapshot.
//
// There's no state machine with "in history" as a state: whether you've been
// somewhere is a fact in the visits collection, not a property of the page.

export type Status = 'booting' | 'choosing' | 'loading' | 'ready' | 'error';

export interface BrowserState {
  status: Status;
  entry: Entry | null; // the committed entry on screen
  content: Content | null; // what it shows (may be the previous page while loading)
  pending: Target | null; // where we're headed, while loading
  error: string | null;
  snapshot: Snapshot; // what was saved for this entry when we arrived
}

const LAST_PERSON = 'sw:last-person';

function rememberPerson(id: string) {
  try {
    window.localStorage.setItem(LAST_PERSON, id);
  } catch {
    // fine, they'll be asked next time
  }
}

function lastPerson(): string | null {
  try {
    return window.localStorage.getItem(LAST_PERSON);
  } catch {
    return null;
  }
}

function titleOf(content: Content): string {
  switch (content.kind) {
    case 'site':
      return content.page.title;
    case 'nowhere':
      return `Nowhere: ${content.address}`;
    case 'search':
      return `${content.result.query} – Search`;
    case 'home':
      return 'Home';
    case 'history':
      return 'History';
    case 'publish':
      return 'Publish';
  }
}

export function useBrowser() {
  const session = useMemo(() => new Session(sessionStorageKV()), []);
  const [state, setState] = useState<BrowserState>({
    status: 'booting',
    entry: null,
    content: null,
    pending: null,
    error: null,
    snapshot: {},
  });

  const entryRef = useRef<Entry | null>(null);
  const inflight = useRef<AbortController | null>(null);
  const landing = useRef<Target | null>(null); // what the URL asked for, while we wait for a person

  /** Only the newest load may finish; starting one cancels the last. */
  const load = useCallback(async (target: Target, person: string, saved?: SavedView) => {
    inflight.current?.abort();
    const ctrl = new AbortController();
    inflight.current = ctrl;
    try {
      const content = await loadContent(target, person, saved, ctrl.signal);
      return ctrl.signal.aborted ? null : content;
    } catch (e) {
      if (isAbort(e) || ctrl.signal.aborted) return null;
      throw e;
    } finally {
      if (inflight.current === ctrl) inflight.current = null;
    }
  }, []);

  const show = useCallback((entry: Entry, content: Content, via: Via | null) => {
    snapshots.patch(entry.id, { view: toSaved(content) });
    setState({
      status: 'ready',
      entry,
      content,
      pending: null,
      error: null,
      snapshot: snapshots.get(entry.id),
    });
    document.title = `${titleOf(content)} · small web`;

    // A visit is arriving at an address. The browser's own pages aren't
    // addresses, and a reload isn't arriving.
    if (via && (content.kind === 'site' || content.kind === 'nowhere')) {
      api
        .recordVisit({
          personId: entry.person,
          address: content.kind === 'site' ? content.page.address : content.address,
          found: content.kind === 'site',
          rev: content.kind === 'site' ? content.page.rev : null,
          title: content.kind === 'site' ? content.page.title : null,
          via,
        })
        .catch((e) => console.warn('Could not record visit', e));
    }
  }, []);

  const fail = useCallback((e: unknown) => {
    const message = e instanceof Error ? e.message : String(e);
    setState((s) => ({
      ...s,
      status: 'error',
      error: /fetch|network/i.test(message) ? "Can't reach the small web. Is the API running?" : message,
    }));
  }, []);

  /** Show an entry that is already in the history (back, forward, reload of the tab). */
  const open = useCallback(
    async (entry: Entry, via: Via | null) => {
      entryRef.current = entry;
      const snap = snapshots.get(entry.id);
      setState({ status: 'loading', entry, content: null, pending: null, error: null, snapshot: snap });
      try {
        const content = await load(entry.target, entry.person, snap.view);
        if (content) show(entry, content, via);
      } catch (e) {
        fail(e);
      }
    },
    [load, show, fail],
  );

  /** First page in this tab, or a URL typed into the real address bar. */
  const start = useCallback(
    (target: Target, person: string) => {
      rememberPerson(person);
      const entry = session.fresh(target, person);
      window.history.replaceState(stateFor(entry), '', urlFor(entry));
      void open(entry, 'typed');
    },
    [session, open],
  );

  /** Go somewhere new. */
  const navigate = useCallback(
    async (target: Target, via: Via, opts: { person?: string } = {}) => {
      const from = entryRef.current;
      const person = opts.person ?? from?.person;
      if (!person) return;
      setState((s) => ({ ...s, status: 'loading', pending: target, error: null }));
      try {
        const content = await load(target, person);
        if (!content) return; // someone navigated again meanwhile
        // following a link to the page you're on doesn't add an entry
        const replace = !!from && from.person === person && sameTarget(from.target, target);
        const entry = replace ? session.replace(from, target, person) : session.push(from, target, person);
        if (replace) window.history.replaceState(stateFor(entry), '', urlFor(entry));
        else window.history.pushState(stateFor(entry), '', urlFor(entry));
        entryRef.current = entry;
        rememberPerson(person);
        show(entry, content, via);
      } catch (e) {
        fail(e);
      }
    },
    [session, load, show, fail],
  );

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const entry = entryFromState(e.state);
      if (!entry) return;
      const direction = session.arrive(entry, entryRef.current);
      void open(entry, direction);
    };
    window.addEventListener('popstate', onPop);

    // Next.js patches history.pushState in an effect of its own router,
    // which runs after ours. Waiting a tick means our first replaceState goes
    // through the patched version and Next keeps its own state alongside ours.
    const boot = window.setTimeout(() => {
      const entry = entryFromState(window.history.state);
      if (entry) {
        // a reload: same entry, same snapshot, no new visit
        session.arrive(entry, null);
        void open(entry, null);
        return;
      }
      const { target, person } = fromUrl(window.location.search);
      const who = person ?? lastPerson();
      if (who) {
        start(target, who);
      } else {
        landing.current = target;
        setState((s) => ({ ...s, status: 'choosing' }));
      }
    }, 0);

    return () => {
      window.clearTimeout(boot);
      window.removeEventListener('popstate', onPop);
      inflight.current?.abort();
    };
  }, [session, open, start]);

  const choosePerson = useCallback(
    (id: string) => {
      const current = entryRef.current;
      if (!current) {
        start(landing.current ?? { kind: 'home' }, id);
        return;
      }
      if (id === current.person) return;
      // Switching person is a navigation: same page, new owner of the history.
      // Going back returns to the previous person too.
      void navigate(current.target, 'typed', { person: id });
    },
    [start, navigate],
  );

  const reload = useCallback(async () => {
    const entry = entryRef.current;
    if (!entry) return;
    // fresh content, same entry: the escape hatch from "the page you left"
    setState((s) => ({ ...s, status: 'loading', pending: entry.target, error: null }));
    try {
      const content = await load(entry.target, entry.person);
      if (content) show(entry, content, null);
    } catch (e) {
      fail(e);
    }
  }, [load, show, fail]);

  const stop = useCallback(() => {
    inflight.current?.abort();
    setState((s) => ({ ...s, status: s.content ? 'ready' : s.status, pending: null }));
  }, []);

  const back = useCallback(() => {
    if (session.canGoBack(entryRef.current)) window.history.back();
  }, [session]);

  const forward = useCallback(() => {
    if (session.canGoForward(entryRef.current)) window.history.forward();
  }, [session]);

  // Pages report into their own entry's snapshot. The id is passed in, so a
  // late scroll event from the page we just left can't land on the new one.
  const remember = useCallback((entryId: string, change: Partial<Snapshot>) => {
    snapshots.patch(entryId, change);
  }, []);

  return {
    ...state,
    person: state.entry?.person ?? null,
    location: state.pending
      ? targetToString(state.pending)
      : state.entry
        ? targetToString(state.entry.target)
        : '',
    canGoBack: session.canGoBack(state.entry),
    canGoForward: session.canGoForward(state.entry),
    navigate,
    back,
    forward,
    reload,
    stop,
    choosePerson,
    remember,
  };
}

export type BrowserApi = ReturnType<typeof useBrowser>;
