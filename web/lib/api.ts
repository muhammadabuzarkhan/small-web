import { API_URL } from './config';
import type {
  DirectoryEntry,
  HistoryPage,
  Page,
  Person,
  SearchResult,
  Via,
} from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...init.headers },
    cache: 'no-store',
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = Array.isArray(body.message) ? body.message.join(', ') : (body.message ?? message);
    } catch {
      // not JSON, keep the status text
    }
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}

const enc = encodeURIComponent;

export const api = {
  people: () => call<Person[]>('/people'),

  directory: (signal?: AbortSignal) => call<DirectoryEntry[]>('/sites', { signal }),

  /** Latest page, or a specific revision. Throws ApiError(404) for nowhere. */
  page: (address: string, rev?: number, signal?: AbortSignal) =>
    call<Page>(`/sites/${enc(address)}${rev ? `?rev=${rev}` : ''}`, { signal }),

  /** The HTML as written, for editing your own site. Only ever goes into a textarea. */
  source: (address: string, signal?: AbortSignal) =>
    call<{ address: string; rev: number; authorId: string; html: string }>(
      `/sites/${enc(address)}/source`,
      { signal },
    ),

  /** Contained HTML for a draft, exactly as it would be served. Stores nothing. */
  preview: (html: string, signal?: AbortSignal) =>
    call<{ title: string | null; html: string }>('/preview', {
      method: 'POST',
      body: JSON.stringify({ html }),
      signal,
    }),

  publish: (body: { address: string; authorId: string; html: string }) =>
    call<{ address: string; rev: number; title: string }>('/sites', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  search: (q: string, signal?: AbortSignal) =>
    call<SearchResult>(`/search?q=${enc(q)}`, { signal }),

  history: (personId: string, before?: string | null, signal?: AbortSignal) =>
    call<HistoryPage>(
      `/people/${enc(personId)}/history?limit=40${before ? `&before=${enc(before)}` : ''}`,
      { signal },
    ),

  recordVisit: (body: {
    personId: string;
    address: string;
    found: boolean;
    rev: number | null;
    title: string | null;
    via: Via;
  }) => call<{ id: string; at: string }>('/visits', { method: 'POST', body: JSON.stringify(body) }),
};

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';
