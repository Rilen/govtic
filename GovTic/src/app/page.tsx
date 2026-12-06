'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, Loader2, AlertTriangle } from 'lucide-react';import { StatsCards } from '@/components/StatsCards';
import { DocumentsTable } from '@/components/DocumentsTable';
import { UploadZone } from '@/components/UploadZone';
import { Timeline } from '@/components/Timeline';
import { cn } from '@/lib/utils';
import type { ProcessedDocument, DashboardStats, EvolutionEvent } from '@/types';

export default function Dashboard() {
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
  const [timelineEvents, setTimelineEvents] = useState<EvolutionEvent[]>([]);
  const [mermaidDiagram, setMermaidDiagram] = useState('');
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setError(null);
      const [docResponse, timelineResponse] = await Promise.all([
        fetch('/api/documents'),
        fetch('/api/timeline'),
      ]);
      if (!docResponse.ok) throw new Error('Erro ao carregar documentos');
      if (!timelineResponse.ok) throw new Error('Erro ao carregar timeline');
      const docData = await docResponse.json();
      const timelineData = await timelineResponse.json();
      setDocuments(docData.documents || []);
      setTimelineEvents(timelineData.events || []);
      setMermaidDiagram(timelineData.mermaidDiagram || '');
      setStats(docData.stats || {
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
      setIsLoading(false);
      setTimelineLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUploadComplete = (doc: ProcessedDocument) => {
    setDocuments(prev => [doc, ...prev]);
    setStats(prev => ({
      totalDocuments: prev.totalDocuments + 1,
      totalGovticMentions: prev.totalGovticMentions + doc.govticCount,
      disciplineDistribution: {
        'Análise de Dados': prev.disciplineDistribution['Análise de Dados'] + (doc.disciplineCounts['Análise de Dados'] || 0),
        'Ciência de Dados': prev.disciplineDistribution['Ciência de Dados'] + (doc.disciplineCounts['Ciência de Dados'] || 0),
        'Arquitetura de Dados': prev.disciplineDistribution['Arquitetura de Dados'] + (doc.disciplineCounts['Arquitetura de Dados'] || 0),
        'Engenharia de Dados': prev.disciplineDistribution['Engenharia de Dados'] + (doc.disciplineCounts['Engenharia de Dados'] || 0),
      },
    }));
    setIsUploading(false);
    // Refresh timeline to include new events
    setTimelineLoading(true);
    fetch('/api/timeline')
      .then(res => res.json())
      .then(data => {
        setTimelineEvents(data.events || []);
        setMermaidDiagram(data.mermaidDiagram || '');
        setTimelineLoading(false);
      });
  };

  const handleRefresh = async () => {
    setIsLoading(true);
    await fetchData();
  };

  const handleReprocess = async () => {
    setTimelineLoading(true);
    try {
      const res = await fetch('/api/reprocess', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        // Refresh timeline data
        const timelineRes = await fetch('/api/timeline');
        const timelineData = await timelineRes.json();
        setTimelineEvents(timelineData.events || []);
        setMermaidDiagram(timelineData.mermaidDiagram || '');
      }
    } catch (err) {
      console.error('Erro no reprocessamento:', err);
    } finally {
      setTimelineLoading(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      const res = await fetch(`/api/documents/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Erro ao excluir documento');
      const data = await res.json();
      if (data.success) {
        // Remove document from local state
        setDocuments(prev => prev.filter(doc => doc.id !== id));
        // Refresh timeline since events were cascade-deleted
        const timelineRes = await fetch('/api/timeline');
        const timelineData = await timelineRes.json();
        setTimelineEvents(timelineData.events || []);
        setMermaidDiagram(timelineData.mermaidDiagram || '');
      }
    } catch (err) {
      console.error('Erro ao excluir documento:', err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">GOVTIC Dashboard</h1>
                <p className="text-xs text-gray-500 dark:text-gray-400">Análise de documentos PDF e trajetória organizacional</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleRefresh}
                disabled={isLoading}
                className={cn(
                  'p-2 rounded-lg transition-colors',
                  'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200',
                  'hover:bg-gray-100 dark:hover:bg-gray-700',
                  'disabled:opacity-50 disabled:cursor-not-allowed'
                )}
                aria-label="Atualizar dados"
              >
                <RefreshCw className={cn('w-5 h-5', isLoading && 'animate-spin')} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0" />
            <p className="text-red-700 dark:text-red-300 text-sm">{error}</p>
            <button
              onClick={handleRefresh}
              className="ml-auto text-sm text-red-600 dark:text-red-400 hover:underline"
            >
              Tentar novamente
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <section aria-labelledby="upload-heading">
              <h2 id="upload-heading" className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Upload de Documento
              </h2>
              <UploadZone
                onUploadComplete={handleUploadComplete}
                disabled={isUploading}
              />
              {isUploading && (
                <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center gap-3">
                  <Loader2 className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin" />
                  <p className="text-blue-700 dark:text-blue-300">Processando documento...</p>
                </div>
              )}
            </section>

            <section aria-labelledby="documents-heading">
              <div className="flex items-center justify-between mb-4">
                <h2 id="documents-heading" className="text-lg font-semibold text-gray-900 dark:text-white">
                  Documentos Processados
                </h2>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {documents.length} documento{documents.length !== 1 ? 's' : ''}
                </span>
              </div>
              <DocumentsTable documents={documents} onDelete={handleDeleteDocument} />
            </section>

            <section aria-labelledby="timeline-heading">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <h2 id="timeline-heading" className="text-lg font-semibold text-gray-900 dark:text-white">
                    Trajetória & Evolução GOVTIC
                  </h2>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {timelineEvents.length} marco{timelineEvents.length !== 1 ? 's' : ''}
                  </span>
                </div>
                <button
                  onClick={handleReprocess}
                  disabled={timelineLoading}
                  className={cn(
                    'flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-800 rounded-lg text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors disabled:opacity-50',
                  )}
                >
                  <RefreshCw className="w-3 h-3" />
                  {timelineLoading ? 'Reprocessando...' : 'Reprocessar todos'}
                </button>
              </div>
              <Timeline
                events={timelineEvents}
                mermaidDiagram={mermaidDiagram}
              />
              {timelineLoading && (
                <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center gap-3">
                  <Loader2 className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin" />
                  <p className="text-blue-700 dark:text-blue-300">Atualizando trajetória...</p>
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-6">
            <StatsCards stats={stats} />
            
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                Como funciona
              </h3>
              <ol className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                <li className="flex items-start gap-2">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-medium flex items-center justify-center">1</span>
                  Faça upload de um PDF contendo o termo <code className="bg-gray-100 dark:bg-gray-700 px-1 rounded">GOVTIC</code>
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-medium flex items-center justify-center">2</span>
                  O sistema extrai o texto e identifica o contexto
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-medium flex items-center justify-center">3</span>
                  Classifica em 4 áreas: Análise, Ciência, Arquitetura e Engenharia de Dados
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-medium flex items-center justify-center">4</span>
                  Visualize os resultados no dashboard em tempo real
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-medium flex items-center justify-center">5</span>
                  Acompanhe a trajetória evolutiva da GOVTIC com marcos cronológicos
                </li>
              </ol>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                Áreas de Classificação
              </h3>
              <div className="space-y-2">
                {([
                  { name: 'Análise de Dados', color: 'blue', desc: 'BI, relatórios, KPIs, visualização' },
                  { name: 'Ciência de Dados', color: 'purple', desc: 'ML, modelos, experimentação, NLP' },
                  { name: 'Arquitetura de Dados', color: 'orange', desc: 'Modelagem, governança, data mesh' },
                  { name: 'Engenharia de Dados', color: 'green', desc: 'Pipelines, ETL, streaming, Spark' },
                ]).map(item => (
                  <div key={item.name} className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <div className={cn('w-3 h-3 rounded', `${item.color}-500`)} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{item.name}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-5">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                Entidades Organizacionais Mapeadas
              </h3>
              <div className="space-y-1 text-xs text-gray-500 dark:text-gray-400">
                {[
                  'SUSTI', 'SUPRODI', 'COORDI', 'COORTI',
                  'GESSINF', 'GEGTFI', 'GESTEC', 'GETAE',
                  'GESDSA', 'NUISER', 'NUSTEC', 'NURLSI',
                  'NUDESA', 'CGTI',
                ].map(entity => (
                  <div key={entity} className="flex items-center gap-2 p-1.5 rounded hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <span className="w-3 h-3 rounded-full bg-indigo-500 dark:bg-indigo-400 flex-shrink-0" />
                    <span className="font-medium">{entity}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </main>

      <footer className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            GOVTIC Dashboard — Powered by Next.js, Neon PostgreSQL & Vercel
          </p>
        </div>
      </footer>
    </div>
  );
}