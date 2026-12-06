'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Search, Timeline as TimelineIcon, Database, FileText, ZoomIn, ZoomOut, RotateCw, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { EvolutionEvent, DataDiscipline } from '@/types';

const MILESTONE_COLORS: Record<string, string> = {
  'Criação/Estruturação': 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
  'Normativo/Decreto': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  'Deliberação/Comitê': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  'Contratação/Projeto': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  'Entrega/Infraestrutura': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  Outro: 'bg-gray-100 text-gray-700 dark:bg-gray-700/30 dark:text-gray-300',
};

interface TimelineProps {
  events: EvolutionEvent[];
  mermaidDiagram: string;
  onEventSelect?: (event: EvolutionEvent) => void;
  searchTerm?: string;
}

const DISCIPLINES: DataDiscipline[] = [
  'Análise de Dados',
  'Ciência de Dados',
  'Arquitetura de Dados',
  'Engenharia de Dados',
];

export function Timeline({ events, mermaidDiagram, onEventSelect, searchTerm: searchTermProp }: TimelineProps) {
  const [isMermaidExpanded, setIsMermaidExpanded] = useState(true);
  const [localSearchTerm, setLocalSearchTerm] = useState('');
  const [selectedDiscipline, setSelectedDiscipline] = useState<DataDiscipline | 'all'>('all');
  const [mermaidReady, setMermaidReady] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const mermaidRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<HTMLDivElement>(null);

  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  const searchTerm = searchTermProp ?? localSearchTerm;

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      securityLevel: 'loose',
      timeline: { useMaxWidth: true },
      flowchart: { useMaxWidth: true },
      htmlLabels: true,
      maxTextSize: 100000,
    });
    setMermaidReady(true);
  }, []);

  const updateTransform = useCallback(() => {
    if (wrapperRef.current) {
      wrapperRef.current.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
      wrapperRef.current.style.transformOrigin = '0 0';
    }
  }, [panX, panY, zoom]);

  const zoomIn = useCallback(() => {
    setZoom((prev) => Math.min(prev + 0.25, 3));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((prev) => Math.max(prev - 0.25, 0.25));
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
  }, []);

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom((prev) => {
        const next = Math.min(Math.max(prev + delta, 0.25), 3);
        return next;
      });
    },
    []
  );

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    setPanStart({ x: e.clientX - panX, y: e.clientY - panY });
    (e.currentTarget as HTMLElement).style.cursor = 'grabbing';
  }, [panX, panY]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isPanning) return;
    setPanX(e.clientX - panStart.x);
    setPanY(e.clientY - panStart.y);
  }, [isPanning, panStart]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    document.documentElement.style.cursor = '';
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (!isPanning) return;
    setIsPanning(false);
    document.documentElement.style.cursor = '';
  }, [isPanning]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    el.addEventListener('wheel', handleWheel, { passive: false });
    document.documentElement.addEventListener('mousemove', handleMouseMove);
    document.documentElement.addEventListener('mouseup', handleMouseUp);
    document.documentElement.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      el.removeEventListener('wheel', handleWheel);
      document.documentElement.removeEventListener('mousemove', handleMouseMove);
      document.documentElement.removeEventListener('mouseup', handleMouseUp);
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [handleWheel, handleMouseMove, handleMouseUp, handleMouseLeave]);

  const renderMermaid = useCallback(async () => {
    if (!mermaidReady || !mermaidRef.current || !isMermaidExpanded) {
      return;
    }

    const container = mermaidRef.current;
    if (!container) {
      return;
    }

    try {
      if (!mermaidDiagram || mermaidDiagram.trim().length === 0) {
        container.innerHTML = `
          <div class="text-center text-gray-500 dark:text-gray-400 py-8">
            <p>Nenhum diagrama disponível. Configure o DATABASE_URL no Vercel para ativar a trajetória evolutiva.</p>
          </div>
        `;
        wrapperRef.current?.setAttribute('style', 'transform: none');
        svgRef.current = null;
        setIsRendering(false);
        return;
      }

      setIsRendering(true);

      const { svg } = await mermaid.render('mermaid-diagram', mermaidDiagram);
      container.innerHTML = svg;
      setZoom(1);
      setPanX(0);
      setPanY(0);
      updateTransform();
    } catch (err) {
      console.error('Mermaid render error:', err);
      container.innerHTML = `
          <div class="text-center text-gray-500 dark:text-gray-400 py-8 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-4">
            <p>Erro ao renderizar diagrama Mermaid. Verifique a configuração do banco de dados.</p>
            <pre class="text-xs text-gray-400 mt-2 overflow-x-auto">${mermaidDiagram.slice(0, 500)}</pre>
          </div>
        `;
      wrapperRef.current?.setAttribute('style', 'transform: none');
      svgRef.current = null;
    } finally {
      setIsRendering(false);
    }
  }, [mermaidDiagram, mermaidReady, isMermaidExpanded, updateTransform]);

  useEffect(() => {
    renderMermaid();
  }, [renderMermaid]);

  const filteredEvents = events.filter((event) => {
    const matchesSearch =
      event.summary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      event.extractedDateText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      event.entities.some((e) => e.toLowerCase().includes(searchTerm.toLowerCase())) ||
      event.context.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDiscipline =
      selectedDiscipline === 'all' || event.discipline === selectedDiscipline;
    return matchesSearch && matchesDiscipline;
  });

  const formatDate = (dateStr: string): string => {
    const fullMatch = dateStr.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
    if (fullMatch) {
      return `${fullMatch[1].padStart(2, '0')}/${fullMatch[2].padStart(2, '0')}/${fullMatch[3]}`;
    }
    const monthYearMatch = dateStr.match(/(\d{1,2})[\/\-\.](\d{4})/);
    if (monthYearMatch) {
      return `${monthYearMatch[1].padStart(2, '0')}/${monthYearMatch[2]}`;
    }
    const yearMatch = dateStr.match(/(\d{4})/);
    if (yearMatch) {
      return yearMatch[1];
    }
    return dateStr;
  };

  function highlightText(text: string, term: string): React.ReactNode {
    if (!term || !text) return text;
    const lowerText = text.toLowerCase();
    const lowerTerm = term.toLowerCase();
    const idx = lowerText.indexOf(lowerTerm);
    if (idx === -1) return text;

    return (
      <>
        {text.slice(0, idx)}
        <mark className="bg-yellow-200 dark:bg-yellow-900/30 px-0.5 rounded">
          {text.slice(idx, idx + term.length)}
        </mark>
        {text.slice(idx + term.length)}
      </>
    );
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden flex flex-col h-full">
      <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TimelineIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-semibold text-gray-900 dark:text-white">Trajetória & Evolução GOVTIC</h3>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedDiscipline}
              onChange={(e) => setSelectedDiscipline(e.target.value as DataDiscipline | 'all')}
              className="text-xs border border-gray-200 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="all">Todas disciplinas</option>
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar marcos..."
                value={localSearchTerm}
                onChange={(e) => setLocalSearchTerm(e.target.value)}
                className="w-32 text-xs pl-7 pr-2 py-1 border border-gray-200 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          {events.length} marco{events.length !== 1 ? 's' : ''} extraído{events.length !== 1 ? 's' : ''} dos documentos processados
        </p>
      </div>

      <div className="flex-1 overflow-hidden relative">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                Diagrama de Evolução (Mermaid)
              </span>
              <span className="ml-2 text-xs text-gray-400 dark:text-gray-500">
                {Math.round(zoom * 100)}%
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={zoomOut}
                className="w-6 h-6 text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                title="Diminuir zoom"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <button
                onClick={resetZoom}
                className="w-6 h-6 text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                title="Resetar zoom (100%)"
              >
                <RotateCw className="w-3 h-3" />
              </button>
              <button
                onClick={zoomIn}
                className="w-6 h-6 text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                title="Aumentar zoom"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              <button
                onClick={() => setIsMermaidExpanded(!isMermaidExpanded)}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {isMermaidExpanded ? 'Recolher' : 'Expandir'}
              </button>
            </div>
          </div>

          <div
            className={`overflow-y-auto transition-all duration-300 ${
              isMermaidExpanded ? 'flex-1' : 'h-0 opacity-0 pointer-events-none mt-0 border-0 pb-0'
            }`}
          >
            <div
              ref={wrapperRef}
              className="w-full min-h-[400px] bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4 overflow-auto"
              onMouseDown={handleMouseDown}
              style={{ cursor: isPanning ? 'grabbing' : 'grab', touchAction: 'none' }}
            >
            <div ref={svgRef} style={{ transformOrigin: '0 0', position: 'relative', minHeight: '400px' }}>
              {!mermaidDiagram || mermaidDiagram.trim().length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full p-8">
                  <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600 mb-4" />
                  <h4 className="text-gray-900 dark:text-white font-medium mb-2">
                    Nenhum marco evolutivo registrado
                  </h4>
                  <p className="text-gray-500 dark:text-gray-400 text-sm max-w-xs text-center">
                    Faça upload de um documento contendo referências à GOVTIC para gerar o fluxo evolutivo.
                  </p>
                </div>
              ) : (
                <>
                  {isRendering && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-gray-900/80 z-10">
                      <div className="text-center">
                        <Loader2 className="w-8 h-8 text-primary animate-spin mb-2" />
                        <p className="text-gray-600 dark:text-gray-300 text-sm">
                          Renderizando diagrama...
                        </p>
                      </div>
                    </div>
                  )}
                  <div ref={mermaidRef} className="w-full h-full" />
                </>
              )}
            </div>
          </div>
          </div>
        </div>

        <div className="h-0 overflow-y-auto bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700">
            <span className="text-xs font-medium text-gray-600 dark:text-gray-300 uppercase tracking-wider">
              Linha do Tempo Cronológica
            </span>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                Nenhum marco evolutivo encontrado com os filtros atuais
              </p>
            </div>
          ) : (
            <div className="py-2">
              {filteredEvents.map((event, index) => (
                <div
                  key={event.id || `${event.position}-${index}`}
                  className={cn(
                    'flex gap-3 border-b border-gray-100 dark:border-gray-700 last:border-0 p-4 group cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors',
                    onEventSelect && 'hover:border-indigo-200 dark:hover:border-indigo-900/50'
                  )}
                  onClick={() => onEventSelect?.(event)}
                >
                  <div className={cn(
                    'w-2.5 h-2.5 rounded-full mt-2 flex-shrink-0',
                    MILESTONE_COLORS[event.milestoneType].replace('bg-', 'bg-').replace('text-', 'border-')
                  )} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2">
                      <span className={cn(
                        'px-2 py-0.5 rounded text-xs font-medium uppercase',
                        MILESTONE_COLORS[event.milestoneType]
                      )}>
                        {event.milestoneType}
                      </span>
                      <span className={cn(
                        'px-2 py-0.5 rounded text-xs font-medium',
                        event.discipline === 'Análise de Dados' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                          event.discipline === 'Ciência de Dados' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' :
                            event.discipline === 'Arquitetura de Dados' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' :
                              'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                      )}>
                        {event.discipline}
                      </span>
                    </div>
                    {searchTerm && event.summary.toLowerCase().includes(searchTerm.toLowerCase()) ? (
                      <p className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                        {highlightText(event.summary, searchTerm)}
                      </p>
                    ) : (
                      <p className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                        {event.summary}
                      </p>
                    )}
                    <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                      <Database className="w-3 h-3" />
                      <span>{formatDate(event.referenceDate)}</span>
                      {event.mentionCount && event.mentionCount > 1 && (
                        <>
                          <span>•</span>
                          <span className="font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/20 px-1.5 py-0.5 rounded">
                            {event.mentionCount}x
                          </span>
                        </>
                      )}
                      {event.entities.length > 0 && (
                        <>
                          <span>•</span>
                          <span className="font-medium text-gray-700 dark:text-gray-300">
                            {event.entities.join(', ')}
                          </span>
                        </>
                      )}
                      <span>•</span>
                      <span>{event.documentFilename}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
