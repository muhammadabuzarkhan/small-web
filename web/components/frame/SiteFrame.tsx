'use client';

import { useEffect, useRef, useState } from 'react';
import { buildSrcdoc, readFrameMessage } from '@/lib/frame';

interface Props {
  /**
   * Changes whenever a different page is shown (entry id + revision).
   * A new value means a brand new iframe, never a new srcdoc on the old one:
   * navigating an existing iframe adds an entry to the tab's history, and
   * then the back button would step through iframe states instead of ours.
   */
  frameKey: string;
  html: string;
  title: string;
  scroll?: number;
  fragment?: string;
  className?: string;
  onNavigate: (href: string) => void;
  onHover?: (href: string | null) => void;
  onScroll?: (y: number) => void;
}

export function SiteFrame({ frameKey, ...rest }: Props) {
  return <Frame key={frameKey} {...rest} />;
}

function Frame({ html, title, scroll, fragment, className, onNavigate, onHover, onScroll }: Omit<Props, 'frameKey'>) {
  const ref = useRef<HTMLIFrameElement>(null);

  // Built once per mount. Later scroll reports must not rebuild it, or the
  // frame would reload under the reader.
  const [srcDoc] = useState(() => buildSrcdoc({ html, scroll, fragment }));

  // Latest callbacks without re-subscribing on every render.
  const handlers = useRef({ onNavigate, onHover, onScroll });
  useEffect(() => {
    handlers.current = { onNavigate, onHover, onScroll };
  });

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // The frame's origin is opaque ("null"), so the origin tells us nothing.
      // What we can trust is which window sent it.
      if (!ref.current || e.source !== ref.current.contentWindow) return;
      const msg = readFrameMessage(e.data);
      if (!msg) return;
      const h = handlers.current;
      if (msg.type === 'navigate') h.onNavigate(msg.href);
      else if (msg.type === 'hover') h.onHover?.(msg.href);
      else h.onScroll?.(msg.y);
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      handlers.current.onHover?.(null); // don't leave a stale link in the status bar
    };
  }, []);

  return (
    <iframe
      ref={ref}
      title={title}
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      className={className}
    />
  );
}
