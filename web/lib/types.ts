// Shapes the API sends back. Kept by hand; the API is small.

export interface Person {
  id: string;
  name: string;
  sites: number;
}

export interface Author {
  id: string;
  name: string;
}

export interface Page {
  address: string;
  rev: number;
  latestRev: number;
  title: string;
  html: string; // already contained by the server
  author: Author;
  publishedAt: string;
}

export interface DirectoryEntry {
  address: string;
  title: string;
  rev: number;
  updatedAt: string;
  author: Author;
}

export interface SearchHit {
  address: string;
  title: string;
  snippet: string;
  author: Author;
}

export interface SearchResult {
  query: string;
  terms: string[];
  hits: SearchHit[];
}

export type Via = 'typed' | 'link' | 'back' | 'forward' | 'history' | 'search';

export interface HistoryItem {
  id: string;
  address: string;
  title: string | null;
  found: boolean;
  rev: number | null;
  via: Via;
  at: string;
}

export interface HistoryPage {
  items: HistoryItem[];
  next: string | null;
}
