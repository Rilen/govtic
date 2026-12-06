'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Loader2, AlertTriangle, Search as SearchIcon, X } from 'lucide-react';
import { StatsCards } from '@/components/StatsCards';
import { DocumentsTable } from '@/components/DocumentsTable';
import { UploadZone } from '@/components/UploadZone';
import { OrgChart } from '@/components/OrgChart';
import { TeamTimeline } from '@/components/TeamTimeline';
import { ActsTimeline } from '@/components/ActsTimeline';
import { cn } from '@/lib/utils';
import type { ProcessedDocument, DashboardStats, EvolutionEvent, DataDiscipline } from '@/types';

type SearchResult = {
  type: 'event' | 'document' | 'occurrence';
  id: string;
  documentId: string;
  documentFilename: string;
  referenceDate: string | null;
  snippet: string;
  highlightedSnippet: string;
  milestoneType: string | null;
  entities: string[];
  discipline: string | null;
  context: string | null;
  position: number | null;
  uploadDate: string | null;
};

type SearchResponse = {
  query: string;
  results: SearchResult[];
  total: number;
  dateRange: { start: string | null; end: string | null };
};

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
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [globalSearchTerm, setGlobalSearchTerm] = useState('');
  const [selectedDiscipline, setSelectedDiscipline] = useState<DataDiscipline | 'all'>('all');
  const [activeTab, setActiveTab] = useState<'estrutura' | 'equipe' | 'atos_contratos'>('estrutura');
  const [searchResults, setSearchResults] = useState<SearchResponse>({
    query: '',
    results: [],
    total: 0,
    dateRange: { start: null, end: null },
  });
  const [searchLoading, setSearchLoading] = useState(false);

  // Compute entity counts dynamically from timeline events
  const entityCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const event of timelineEvents) {
      for (const entity of event.entities) {
        counts[entity] = (counts[entity] || 0) + 1;
      }
    }
    return Object.entries(counts)
      .sort(([, a], [, b]) => b - a)
      .map(([entity, count]) => ({ entity, count }));
  }, [timelineEvents]);

  // Debounce e AbortController para busca otimizada
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Status de conexão e sincronização com o banco
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(null);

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
      setLastSync(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    // Atalho de teclado: / ou Ctrl+K / Cmd+K para focar a busca global
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && (e.target as HTMLElement).tagName !== 'INPUT') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    // Status de conexão online/offline
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    setIsOnline(navigator.onLine);

    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      if (searchAbortRef.current) searchAbortRef.current.abort();
    };
  }, []);

  const handleSearch = useCallback((term: string) => {
    setGlobalSearchTerm(term);

    // Cancelar requisição anterior se existir
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }

    // Limpar debounce anterior
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    // Debounce: aguardar 400ms após parar de digitar
    searchDebounceRef.current = setTimeout(async () => {
      const trimmed = term.trim();

      // Exigir mínimo 3 caracteres para disparar busca
      if (trimmed.length < 3) {
        setSearchResults({
          query: '',
          results: [],
          total: 0,
          dateRange: { start: null, end: null },
        });
        setSearchLoading(false);
        return;
      }

      setSearchLoading(true);
      searchAbortRef.current = new AbortController();

      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: searchAbortRef.current.signal,
        });
        if (!res.ok) throw new Error('Erro na busca');
        const data = await res.json();
        setSearchResults(data);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // Requisição cancelada, ignorar
          return;
        }
        console.error('Erro na busca:', err);
      } finally {
        setSearchLoading(false);
      }
    }, 400);
  }, []);

  const handleClearSearch = () => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    setGlobalSearchTerm('');
    setSearchResults({
      query: '',
      results: [],
      total: 0,
      dateRange: { start: null, end: null },
    });
  };

  const handleUploadComplete = (docs: ProcessedDocument[]) => {
    setDocuments(prev => [...docs, ...prev]);
    setStats(prev => {
      const newDocs = docs.length;
      const newMentions = docs.reduce((sum, d) => sum + d.govticCount, 0);
      const newDistribution = { ...prev.disciplineDistribution };
      docs.forEach(doc => {
        newDistribution['Análise de Dados'] += doc.disciplineCounts['Análise de Dados'] || 0;
        newDistribution['Ciência de Dados'] += doc.disciplineCounts['Ciência de Dados'] || 0;
        newDistribution['Arquitetura de Dados'] += doc.disciplineCounts['Arquitetura de Dados'] || 0;
        newDistribution['Engenharia de Dados'] += doc.disciplineCounts['Engenharia de Dados'] || 0;
      });
      return {
        totalDocuments: prev.totalDocuments + newDocs,
        totalGovticMentions: prev.totalGovticMentions + newMentions,
        disciplineDistribution: newDistribution,
      };
    });
    setIsUploading(false);
    // Refresh timeline to include new events (bypass cache with timestamp)
    setTimelineLoading(true);
    const ts = Date.now();
    fetch(`/api/timeline?t=${ts}`, { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        setTimelineEvents(data.events || []);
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
        // Refresh timeline data (bypass cache)
        const ts = Date.now();
        const timelineRes = await fetch(`/api/timeline?t=${ts}`, { cache: 'no-store' });
        const timelineData = await timelineRes.json();
        setTimelineEvents(timelineData.events || []);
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
        // Refresh timeline since events were cascade-deleted (bypass cache)
        const ts = Date.now();
        const timelineRes = await fetch(`/api/timeline?t=${ts}`, { cache: 'no-store' });
        const timelineData = await timelineRes.json();
        setTimelineEvents(timelineData.events || []);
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
              {isOnline !== null && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-gray-100 dark:bg-gray-700 text-[10px] font-medium">
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      isOnline ? 'bg-green-500' : 'bg-red-500'
                    )}
                    aria-label={isOnline ? 'Conectado' : 'Desconectado'}
                  />
                  <span className={cn('text-gray-600 dark:text-gray-300', !isOnline && 'font-medium')}>
                    {isOnline ? 'Online' : 'Offline'}
                  </span>
                  {lastSync && (
                    <span className="text-gray-400">• Sincronizado {lastSync}</span>
                  )}
                </div>
              )}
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
              <div className="relative hidden sm:block">
                <SearchIcon className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Buscar na trajetória..."
                  value={globalSearchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="w-48 text-xs pl-7 pr-2 py-1.5 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                {globalSearchTerm && (
                  <button
                    onClick={() => handleClearSearch()}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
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
              <DocumentsTable
                documents={documents}
                onDelete={handleDeleteDocument}
                selectedDiscipline={selectedDiscipline}
                onDisciplineChange={setSelectedDiscipline}
              />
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

              <div className="flex gap-1 mb-3 border-b border-gray-200 dark:border-gray-700 pb-1">
                <button
                  onClick={() => setActiveTab('estrutura')}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium border-b-2 transition-all',
                    activeTab === 'estrutura'
                      ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/10'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                  )}
                >
                  1. Estrutura (Organograma)
                </button>
                <button
                  onClick={() => setActiveTab('equipe')}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium border-b-2 transition-all',
                    activeTab === 'equipe'
                      ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/10'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                  )}
                >
                  2. Equipe & Nomeações
                </button>
                <button
                  onClick={() => setActiveTab('atos_contratos')}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium border-b-2 transition-all',
                    activeTab === 'atos_contratos'
                      ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/10'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                  )}
                >
                  3. Atos, Contratos & Decretos
                </button>
              </div>

              <div className="space-y-2">
                {activeTab === 'estrutura' && (
                  <OrgChart events={timelineEvents} />
                )}
                {activeTab === 'equipe' && (
                  <TeamTimeline events={timelineEvents} />
                )}
                {activeTab === 'atos_contratos' && (
                  <ActsTimeline events={timelineEvents} />
                )}
              </div>

              {timelineLoading && (
                <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center gap-3">
                  <Loader2 className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin" />
                  <p className="text-blue-700 dark:text-blue-300">Reclassificando documentos...</p>
                </div>
              )}
            </section>

            {globalSearchTerm && (
              <section aria-labelledby="search-heading" className="mt-6">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <SearchIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    <h3 id="search-heading" className="text-lg font-semibold text-gray-900 dark:text-white">
                      Busca: "{globalSearchTerm}"
                    </h3>
                  </div>
                  <button
                    onClick={handleClearSearch}
                    className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                  >
                    Limpar busca
                  </button>
                </div>
                {searchLoading && (
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-center gap-3">
                    <Loader2 className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin" />
                    <p className="text-blue-700 dark:text-blue-300 text-sm">Buscando...</p>
                  </div>
                )}
                {!searchLoading && searchResults.total === 0 && (
                  <div className="p-8 text-center">
                    <SearchIcon className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <p className="text-gray-500 dark:text-gray-400 text-sm">
                      Nenhuma ocorrência de "{globalSearchTerm}" encontrada
                    </p>
                  </div>
                )}
                {!searchLoading && searchResults.total > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-gray-600 dark:text-gray-300 mb-2">
                      {searchResults.total} ocorrência{searchResults.total !== 1 ? 's' : ''} encontrada{searchResults.total !== 1 ? 's' : ''}
                      {searchResults.dateRange.start && (
                        <span className="ml-2 text-xs text-gray-400">
                          entre {searchResults.dateRange.start} e {searchResults.dateRange.end}
                        </span>
                      )}
                    </p>
                    <div className="space-y-2">
                      {searchResults.results.map((result, index) => (
                        <div
                          key={index}
                          className="p-3 rounded-lg border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50"
                        >
                          <div className="flex items-start gap-2 mb-1">
                            <span
                              className={result.type === 'event' ? 'text-[10px] font-medium uppercase px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' : 'text-[10px] font-medium uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 dark:bg-gray-700/30 dark:text-gray-300'}
                            >
                              {result.type === 'event' ? result.milestoneType : result.type === 'document' ? 'Documento' : 'Ocorrência'}
                            </span>
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              {result.documentFilename}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700 dark:text-gray-300">
                            {result.highlightedSnippet ? (
                              <span dangerouslySetInnerHTML={{ __html: result.highlightedSnippet }} />
                            ) : (
                              result.snippet
                            )}
                          </p>
                          <div className="flex items-center gap-2 text-[10px] text-gray-400 mt-1">
                            {result.referenceDate && (
                              <span>📅 {result.referenceDate}</span>
                            )}
                            {result.entities && result.entities.length > 0 && (
                              <span>🏷️ {result.entities.join(', ')}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>

          <aside className="space-y-6">
            <StatsCards stats={stats} onFilterDiscipline={setSelectedDiscipline} />
            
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
              {entityCounts.length === 0 ? (
                <div className="flex items-center justify-center h-16 text-center">
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    Nenhuma entidade identificada nos documentos processados.
                  </span>
                </div>
              ) : (
                <div className="space-y-1 text-xs text-gray-500 dark:text-gray-400">
                  {entityCounts.map(({ entity, count }) => (
                    <div
                      key={entity}
                      className="flex items-center gap-2 p-1.5 rounded hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer"
                      onClick={() => setGlobalSearchTerm(entity)}
                    >
                      <span className="w-3 h-3 rounded-full bg-indigo-500 dark:bg-indigo-400 flex-shrink-0" />
                      <span className="font-medium">{entity}</span>
                      <span className="ml-auto text-[10px] font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-1.5 py-0.5 rounded">
                        {count}x
                      </span>
                    </div>
                  ))}
                </div>
              )}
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