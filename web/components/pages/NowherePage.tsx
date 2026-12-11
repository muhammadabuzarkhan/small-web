'use client';

import { Address, PageShell } from './common';

interface Props {
  address: string;
  reason: 'missing' | 'outside' | 'invalid';
  canGoBack: boolean;
  onBack: () => void;
  onPublish: (address: string) => void;
  onSearch: (q: string) => void;
}

// Broken links are part of the small web, so this is a page like any other:
// it's in the history, you can go back to it, and it says plainly what happened.
export function NowherePage({ address, reason, canGoBack, onBack, onPublish, onSearch }: Props) {
  const words = address.replace(/\.zz$/, '').replace(/[-.]+/g, ' ').trim();

  return (
    <PageShell title="Nowhere" subtitle={<Address>{address}</Address>}>
      {reason === 'missing' && (
        <>
          <p className="text-lg leading-relaxed text-stone-700">
            Nothing has been published at this address. Maybe it never was, maybe the link was a
            hope rather than a promise. Either way, it&rsquo;s free.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              className="rounded-lg bg-teal-700 px-4 py-2 font-medium text-white hover:bg-teal-800"
              onClick={() => onPublish(address)}
            >
              Publish something here
            </button>
            {words && (
              <button
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 hover:border-teal-700"
                onClick={() => onSearch(words)}
              >
                Search for &ldquo;{words}&rdquo;
              </button>
            )}
          </div>
        </>
      )}

      {reason === 'outside' && (
        <p className="text-lg leading-relaxed text-stone-700">
          That address is out on the big web. This browser only goes to the small one, where every
          address ends in <Address>.zz</Address>. The page that linked here was pointing somewhere we
          don&rsquo;t follow.
        </p>
      )}

      {reason === 'invalid' && (
        <p className="text-lg leading-relaxed text-stone-700">
          That isn&rsquo;t an address. Addresses look like <Address>tidepool.zz</Address>: letters,
          numbers and dashes, ending in <Address>.zz</Address>.
        </p>
      )}

      {canGoBack && (
        <button className="mt-8 text-teal-800 hover:underline" onClick={onBack}>
          &larr; Back to where you were
        </button>
      )}
    </PageShell>
  );
}
