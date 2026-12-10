'use client';

import type { ReactNode } from 'react';

function ToolButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-700 transition hover:bg-stone-200 disabled:cursor-default disabled:text-stone-300 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

// Small inline icons, so there's nothing to install.
const icon = (d: string) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const BACK = icon('M15 18l-6-6 6-6');
const FORWARD = icon('M9 18l6-6-6-6');
const RELOAD = icon('M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5');
const STOP = icon('M6 6l12 12M18 6L6 18');
const HOME = icon('M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10');

export function Toolbar({
  canGoBack,
  canGoForward,
  loading,
  onBack,
  onForward,
  onReload,
  onStop,
  onHome,
  children,
}: {
  canGoBack: boolean;
  canGoForward: boolean;
  loading: boolean;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onStop: () => void;
  onHome: () => void;
  children: ReactNode; // address bar and friends
}) {
  return (
    <div className="flex items-center gap-1 px-2 py-1.5">
      <ToolButton label="Back" onClick={onBack} disabled={!canGoBack}>
        {BACK}
      </ToolButton>
      <ToolButton label="Forward" onClick={onForward} disabled={!canGoForward}>
        {FORWARD}
      </ToolButton>
      {loading ? (
        <ToolButton label="Stop" onClick={onStop}>
          {STOP}
        </ToolButton>
      ) : (
        <ToolButton label="Reload" onClick={onReload}>
          {RELOAD}
        </ToolButton>
      )}
      <ToolButton label="Home" onClick={onHome}>
        {HOME}
      </ToolButton>
      <div className="ml-1 flex min-w-0 flex-1 items-center gap-3">{children}</div>
    </div>
  );
}
