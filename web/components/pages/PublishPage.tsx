'use client';

import { useEffect, useRef, useState } from 'react';
import { isAddress, normalizeAddress } from '@/lib/address';
import { api, ApiError, isAbort } from '@/lib/api';
import type { Snapshot } from '@/lib/navigation/snapshots';
import type { DirectoryEntry, Person } from '@/lib/types';
import { SiteFrame } from '../frame/SiteFrame';

interface Props {
  entryId: string;
  person: Person | undefined;
  address?: string; // from about:publish?address=
  draft?: { address: string; html: string };
  directory: DirectoryEntry[];
  remember: (entryId: string, change: Partial<Snapshot>) => void;
  onPublished: (address: string) => void;
}

const starter = (address: string) => {
  const name = address.replace(/\.zz$/, '').replace(/-/g, ' ') || 'My page';
  return `<title>${name}</title>
<style>
  body { max-width: 38rem; margin: 3rem auto; padding: 0 1rem; font-family: Georgia, serif; line-height: 1.6; }
  h1 { font-weight: normal; }
</style>

<h1>${name}</h1>

<p>Write something here. One page is all you get, so make it a good one.</p>

<p>Link to other sites by their address, like <a href="the-index.zz">the index</a>.</p>
`;
};

type Standing =
  | { kind: 'empty' }
  | { kind: 'invalid' }
  | { kind: 'new'; address: string }
  | { kind: 'yours'; address: string; nextRev: number }
  | { kind: 'taken'; address: string; by: string };

function standingOf(raw: string, person: Person | undefined, directory: DirectoryEntry[]): Standing {
  if (!raw.trim()) return { kind: 'empty' };
  const address = normalizeAddress(raw);
  if (!isAddress(address)) return { kind: 'invalid' };
  const site = directory.find((d) => d.address === address);
  if (!site) return { kind: 'new', address };
  if (site.author.id === person?.id) return { kind: 'yours', address, nextRev: site.rev + 1 };
  return { kind: 'taken', address, by: site.author.name };
}

export function PublishPage({ entryId, person, address: given, draft, directory, remember, onPublished }: Props) {
  // A draft saved with this entry wins: going back to the publish page shows
  // what you'd typed, not a fresh form.
  const [address, setAddress] = useState(draft?.address ?? given ?? '');
  const [html, setHtml] = useState(draft?.html ?? '');
  const edited = useRef(!!draft);
  const [preview, setPreview] = useState<{ html: string; title: string | null; n: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const standing = standingOf(address, person, directory);

  // No draft yet: editing your own site starts from what's there, anything
  // else starts from a small template.
  useEffect(() => {
    if (draft) return;
    const ctrl = new AbortController();
    const fill = (text: string) => {
      if (!edited.current) setHtml(text);
    };
    if (given) {
      // the source says whose it is, so this doesn't depend on the directory having loaded
      api
        .source(given, ctrl.signal)
        .then((s) => fill(s.authorId === person?.id ? s.html : starter(given)))
        .catch((e) => !isAbort(e) && fill(starter(given)));
    } else {
      // via a promise so it isn't a synchronous setState inside the effect
      void Promise.resolve().then(() => !ctrl.signal.aborted && fill(starter('')));
    }
    return () => ctrl.abort();
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the draft with this entry.
  useEffect(() => {
    if (!html) return;
    const t = window.setTimeout(() => remember(entryId, { draft: { address, html } }), 300);
    return () => window.clearTimeout(t);
  }, [address, html, entryId, remember]);

  // Preview through the server's containment, so it's exactly what readers get.
  useEffect(() => {
    if (!html) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      api
        .preview(html, ctrl.signal)
        .then((p) => setPreview((old) => ({ ...p, n: (old?.n ?? 0) + 1 })))
        .catch(() => {});
    }, 400);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [html]);

  const canPublish = !!person && !busy && !!html.trim() && (standing.kind === 'new' || standing.kind === 'yours');

  const publish = async () => {
    if (!canPublish || !person) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.publish({ address, authorId: person.id, html });
      onPublished(res.address);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't publish. Is the API running?");
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-stone-50">
      <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 px-4 py-3">
        <label className="flex items-center gap-2">
          <span className="text-sm text-stone-600">Address</span>
          <input
            aria-label="Address to publish at"
            className="w-64 rounded-md border border-stone-300 bg-white px-3 py-1.5 font-mono text-sm outline-none focus:border-teal-600"
            placeholder="your-name.zz"
            value={address}
            spellCheck={false}
            autoCapitalize="off"
            onChange={(e) => setAddress(e.target.value)}
          />
        </label>
        <span className="text-sm text-stone-600" aria-live="polite">
          {standing.kind === 'invalid' && 'Addresses look like name.zz'}
          {standing.kind === 'new' && 'Nobody lives here yet. It will be yours.'}
          {standing.kind === 'yours' && `Your site. This will be revision ${standing.nextRev}.`}
          {standing.kind === 'taken' && (
            <span className="text-rose-700">This is {standing.by}&rsquo;s site. Pick another address.</span>
          )}
        </span>
        <div className="ml-auto flex items-center gap-3">
          {error && <span className="text-sm text-rose-700">{error}</span>}
          <button
            className="rounded-lg bg-teal-700 px-4 py-1.5 font-medium text-white hover:bg-teal-800 disabled:bg-stone-300"
            disabled={!canPublish}
            onClick={() => void publish()}
            title="Ctrl+Enter"
          >
            {busy ? 'Publishing…' : 'Publish'}
          </button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-2">
        <textarea
          aria-label="Page HTML"
          className="min-h-0 resize-none border-r border-stone-200 bg-white p-4 font-mono text-sm leading-relaxed text-stone-800 outline-none"
          value={html}
          spellCheck={false}
          onChange={(e) => {
            edited.current = true;
            setHtml(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void publish();
            }
          }}
        />
        <div className="flex min-h-0 flex-col">
          <div className="border-b border-stone-200 px-4 py-1.5 text-xs text-stone-500">
            Preview{preview?.title ? `: ${preview.title}` : ''}. Scripts, forms and remote files are
            removed, just as they will be for readers. Links don&rsquo;t go anywhere from here.
          </div>
          {preview && (
            <SiteFrame
              frameKey={`${entryId}:preview:${preview.n}`}
              html={preview.html}
              title="Preview"
              className="min-h-0 w-full flex-1 border-0 bg-white"
              onNavigate={() => {}}
            />
          )}
        </div>
      </div>
    </div>
  );
}
