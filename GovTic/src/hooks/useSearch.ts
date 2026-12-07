/**
 * @module hooks/useSearch
 *
 * Hook para busca global com debounce e AbortController.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SearchResponse } from '@/types';

export function useSearch() {
  const [results, setResults] = useState<SearchResponse>({
    query: '',
    results: [],
    total: 0,
    dateRange: { start: null, end: null },
  });
  const [loading, setLoading] = useState(false);

  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);

  const clearPending = useCallback(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
      searchAbortRef.current = null;
    }
  }, []);

  useEffect(() => {
    return clearPending;
  }, [clearPending]);

  const search = useCallback((term: string) => {
    clearPending();

    setResults({
      query: term,
      results: [],
      total: 0,
      dateRange: { start: null, end: null },
    });

    const trimmed = term.trim();
    if (trimmed.length < 3) {
      setLoading(false);
      return;
    }

    setLoading(true);
    searchAbortRef.current = new AbortController();

    searchDebounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: searchAbortRef.current?.signal,
        });
        if (!res.ok) throw new Error('Erro na busca');
        const data = await res.json();
        setResults(data);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        console.error('Erro na busca:', err);
      } finally {
        setLoading(false);
      }
    }, 400);
  }, [clearPending]);

  const clear = useCallback(() => {
    clearPending();
    setResults({
      query: '',
      results: [],
      total: 0,
      dateRange: { start: null, end: null },
    });
  }, [clearPending]);

  return { results, loading, search, clear };
}
