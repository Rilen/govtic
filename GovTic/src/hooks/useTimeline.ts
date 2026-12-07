/**
 * @module hooks/useTimeline
 *
 * Hook para carregar eventos evolutivos e o diagrama Mermaid.
 * Toda comunicação com o servidor é feita via fetch nas API routes.
 */

import { useCallback, useEffect, useState } from 'react';
import type { EvolutionEvent } from '@/types';

export function useTimeline() {
  const [events, setEvents] = useState<EvolutionEvent[]>([]);
  const [mermaidDiagram, setMermaidDiagram] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const res = await fetch('/api/timeline');
      if (!res.ok) throw new Error('Erro ao buscar timeline');
      const data = await res.json();
      setEvents(data.events || []);
      setMermaidDiagram(data.mermaidDiagram || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = load;

  return { events, mermaidDiagram, loading, error, refresh };
}
