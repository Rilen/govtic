/**
 * @module hooks/useDocuments
 *
 * Hook para carregar documentos e estatísticas do dashboard.
 * Toda comunicação com o servidor é feita via fetch nas API routes.
 */

import { useCallback, useEffect, useState } from 'react';
import type { ProcessedDocument, DashboardStats } from '@/types';

export function useDocuments() {
  const [documents, setDocuments] = useState<ProcessedDocument[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalDocuments: 0,
    totalGovticMentions: 0,
    disciplineDistribution: {
      'Análise de Dados': 0,
      'Ciência de Dados': 0,
      'Arquitetura de Dados': 0,
      'Engenharia de Dados': 0,
    },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const res = await fetch('/api/documents');
      if (!res.ok) throw new Error('Erro ao buscar documentos');
      const data: { documents: ProcessedDocument[]; stats: DashboardStats } =
        await res.json();
      setDocuments(data.documents || []);
      setStats(data.stats || {
        totalDocuments: 0,
        totalGovticMentions: 0,
        disciplineDistribution: {
          'Análise de Dados': 0,
          'Ciência de Dados': 0,
          'Arquitetura de Dados': 0,
          'Engenharia de Dados': 0,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(() => {
    load();
  }, [load]);

  return { documents, stats, loading, error, refresh };
}
