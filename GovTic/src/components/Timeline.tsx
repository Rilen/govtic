'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Search, Timeline as TimelineIcon, Database, FileText, ZoomIn, ZoomOut, RotateCw, Maximize, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { EvolutionEvent, DataDiscipline } from '@/types';
import { MILESTONE_COLORS, DISCIPLINES } from '@/lib/domain';

interface TimelineProps {
  events: EvolutionEvent[];
  mermaidDiagram: string;
  onEventSelect?: (event: EvolutionEvent) => void;
  searchTerm?: string;
}

export function Timeline({ events, mermaidDiagram, onEventSelect, searchTerm: searchTermProp }: TimelineProps) {
  const [isMermaidExpanded, setIsMermaidExpanded] = useState(true);
  const [localSearchTerm, setLocalSearchTerm] = useState('');
  const [selectedDiscipline, setSelectedDiscipline] = useState<DataDiscipline | 'all'>('all');
  const [mermaidReady, setMermaidReady] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
const mermaidRef = useRef<HTMLDivElement>(null);
const wrapperRef = useRef<HTMLDivElement>(null);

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
      const el = wrapperRef.current;
      el.style.setProperty('--mermaid-pan-x', `${panX}px`);
      el.style.setProperty('--mermaid-pan-y', `${panY}px`);
      el.style.setProperty('--mermaid-zoom', zoom.toString());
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

  const fitToScreen = useCallback(() => {
    if (!wrapperRef.current || !mermaidRef.current) return;
    const wrapper = wrapperRef.current;
    const svg = mermaidRef.current.querySelector('svg');
    if (!svg) return;
    const wrapperRect = wrapper.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    if (svgRect.width <= 0 || svgRect.height <= 0) return;
    const scaleX = (wrapperRect.width - 32) / svgRect.width;
    const scaleY = (wrapperRect.height - 32) / svgRect.height;
    const zoom = Math.min(Math.max(Math.min(scaleX, scaleY), 0.25), 3);
    setZoom(zoom);
    setPanX(0);
    setPanY(0);
    updateTransform();
  }, [updateTransform]);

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
  }, [panX, panY]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isPanning) return;
    setPanX(e.clientX - panStart.x);
    setPanY(e.clientY - panStart.y);
  }, [isPanning, panStart]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (!isPanning) return;
    setIsPanning(false);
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
          <div class="govtic-mermaid-empty">
            <div class="govtic-mermaid-empty-icon">
              <svg class="w-12 h-12 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h4 class="govtic-mermaid-empty-title">Nenhum marco evolutivo registrado</h4>
            <p class="govtic-mermaid-empty-desc">
              Faça upload de um documento contendo referências à GOVTIC para gerar o fluxo evolutivo.
            </p>
          </div>
        `;
        wrapperRef.current?.style.setProperty('--mermaid-pan-x', '0px');
        wrapperRef.current?.style.setProperty('--mermaid-pan-y', '0px');
        wrapperRef.current?.style.setProperty('--mermaid-zoom', '1');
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
          <div class="govtic-mermaid-error">
            <p>Erro ao renderizar diagrama Mermaid. Verifique a configuração do banco de dados.</p>
            <pre class="govtic-mermaid-error-code">${mermaidDiagram.slice(0, 500)}</pre>
          </div>
        `;
        wrapperRef.current?.style.setProperty('--mermaid-pan-x', '0px');
        wrapperRef.current?.style.setProperty('--mermaid-pan-y', '0px');
        wrapperRef.current?.style.setProperty('--mermaid-zoom', '1');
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
    <div className="govtic-card flex flex-col h-full">
      <div className="govtic-card-header">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TimelineIcon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="govtic-card-header-title">Trajetória & Evolução GOVTIC</h3>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedDiscipline}
              onChange={(e) => setSelectedDiscipline(e.target.value as DataDiscipline | 'all')}
              className="govtic-select"
            >
              <option value="all">Todas disciplinas</option>
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <div className="govtic-search-wrapper relative">
              <Search className="govtic-search-icon" />
              <input
                type="text"
                placeholder="Buscar marcos..."
                value={localSearchTerm}
                onChange={(e) => setLocalSearchTerm(e.target.value)}
                className="govtic-search-input w-32"
              />
            </div>
          </div>
        </div>
        <p className="govtic-section-title">
          {events.length} marco{events.length !== 1 ? 's' : ''} extraído{events.length !== 1 ? 's' : ''} dos documentos processados
        </p>
      </div>

      <div className="flex-1 overflow-hidden relative">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="govtic-section-title">
                Diagrama de Evolução (Mermaid)
              </span>
              <span className="govtic-mermaid-zoom-percent">
                {Math.round(zoom * 100)}%
              </span>
            </div>
            <div className="govtic-mermaid-controls">
              <button
                onClick={zoomOut}
                className="govtic-btn govtic-btn-ghost"
                title="Diminuir zoom"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <button
                onClick={resetZoom}
                className="govtic-btn govtic-btn-ghost"
                title="Resetar zoom (100%)"
              >
                <RotateCw className="w-3 h-3" />
              </button>
              <button
                onClick={zoomIn}
                className="govtic-btn govtic-btn-ghost"
                title="Aumentar zoom"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              <button
                onClick={fitToScreen}
                className="govtic-btn govtic-btn-ghost"
                title="Ajustar à tela"
              >
                <Maximize className="w-3 h-3" />
              </button>
              <button
                onClick={() => setIsMermaidExpanded(!isMermaidExpanded)}
                className="govtic-btn-ghost text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {isMermaidExpanded ? 'Recolher' : 'Expandir'}
              </button>
            </div>
          </div>

          <div
            className={`govtic-mermaid-list ${isMermaidExpanded ? 'flex-1' : 'h-0 opacity-0 pointer-events-none mt-0 border-0 pb-0'} transition-all duration-300`}
          >
          <div
            className={cn(
              'govtic-mermaid-viewport',
              isPanning ? 'cursor-grabbing' : 'cursor-grab'
            )}
            onMouseDown={handleMouseDown}
          >
            <div
              ref={wrapperRef}
              className="govtic-mermaid-wrapper min-h-[400px]"
            >
              {!mermaidDiagram || mermaidDiagram.trim().length === 0 ? (
                <div className="govtic-mermaid-empty">
                  <div className="govtic-mermaid-empty-icon">
                    <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600" />
                  </div>
                  <h4 className="govtic-mermaid-empty-title">Nenhum marco evolutivo registrado</h4>
                  <p className="govtic-mermaid-empty-desc">
                    Faça upload de um documento contendo referências à GOVTIC para gerar o fluxo evolutivo.
                  </p>
                </div>
              ) : (
                <>
                  {isRendering && (
                    <div className="govtic-mermaid-rendering">
                      <div className="govtic-mermaid-rendering-content">
                        <Loader2 className="govtic-mermaid-rendering-icon" />
                        <p className="govtic-mermaid-rendering-text">Renderizando diagrama...</p>
                      </div>
                    </div>
                  )}
                  <div ref={mermaidRef} className="govtic-mermaid-canvas" />
                </>
              )}
            </div>
          </div>
          </div>
        </div>

        <div className="govtic-timeline-list">
          <div className="govtic-timeline-list-header">
            <span className="govtic-timeline-list-title">Linha do Tempo Cronológica</span>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="govtic-empty-state">
              <div className="govtic-empty-state-icon">
                <FileText className="w-10 h-10 text-gray-300 dark:text-gray-600" />
              </div>
              <p className="govtic-empty-state-title">Nenhum marco evolutivo encontrado com os filtros atuais</p>
            </div>
          ) : (
            <div className="py-2">
              {filteredEvents.map((event, index) => (
                <div
                  key={event.id || `${event.position}-${index}`}
                  className={cn(
                    'govtic-event-item group',
                    onEventSelect && 'hover:border-indigo-200 dark:hover:border-indigo-900/50'
                  )}
                  onClick={() => onEventSelect?.(event)}
                >
                  <div
                    className={cn(
                      'govtic-event-marker',
                      MILESTONE_COLORS[event.milestoneType].replace('bg-', 'bg-').replace('text-', 'border-')
                    )}
                  />
                  <div className="govtic-event-content">
                    <div className="govtic-event-header">
                      <span
                        className={cn(
                          'govtic-badge-marco',
                          MILESTONE_COLORS[event.milestoneType]
                        )}
                      >
                        {event.milestoneType}
                      </span>
                      <span
                        className={cn(
                          'govtic-badge-disciplina',
                          event.discipline === 'Análise de Dados' ? 'govtic-badge-disciplina-analise' :
                            event.discipline === 'Ciência de Dados' ? 'govtic-badge-disciplina-ciencia' :
                              event.discipline === 'Arquitetura de Dados' ? 'govtic-badge-disciplina-arquitetura' :
                                'govtic-badge-disciplina-engenharia'
                        )}
                      >
                        {event.discipline}
                      </span>
                    </div>
                    {searchTerm && event.summary.toLowerCase().includes(searchTerm.toLowerCase()) ? (
                      <p className="govtic-event-summary">
                        {highlightText(event.summary, searchTerm)}
                      </p>
                    ) : (
                      <p className="govtic-event-summary">{event.summary}</p>
                    )}
                    <div className="govtic-event-meta">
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
