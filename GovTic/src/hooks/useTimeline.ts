/**
 * @module hooks/useTimeline
 *
 * Hook para carregar eventos evolutivos e o diagrama Mermaid.
 */

import { useCallback, useEffect, useState } from 'react';
import { getTimelineData } from '@/lib/services/timelineService';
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
      const { events: evts, mermaidDiagram } = await getTimelineData();
      setEvents(evts);
      setMermaidDiagram(mermaidDiagram);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      const { events: evts, mermaidDiagram } = await getTimelineData();
      setEvents(evts);
      setMermaidDiagram(mermaidDiagram);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido');
    } finally {
      setLoading(false);
    }
  }, []);

  return { events, mermaidDiagram, loading, error, refresh };
}
