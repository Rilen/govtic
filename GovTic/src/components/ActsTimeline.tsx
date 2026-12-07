'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { FileText, ZoomIn, ZoomOut, RotateCw, Maximize, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { generateMermaidDiagram } from '@/lib/mermaid-builder';
import type { EvolutionEvent } from '@/types';
import { GOVTIC_TRACK_LABELS } from '@/lib/domain';

type AtoTipo = 'Contratos & Adesões' | 'Portarias de Fiscalização' | 'Decretos & Normativos' | 'Chamadas Públicas & Atas' | 'Outros';

const TIPO_PALAVRAS: Record<AtoTipo, string[]> = {
  'Contratos & Adesões': ['contrato', 'adesão', 'adesao', 'extrato de contrato'],
  'Portarias de Fiscalização': ['portaria govtic', 'fiscalização', 'fiscalizacao', 'portaria nº'],
  'Decretos & Normativos': ['decreto', 'lei complementar', 'resolução', 'resolucao', 'normativo'],
  'Chamadas Públicas & Atas': ['chamada pública', 'chamada publica', 'ata', 'edital', 'licitação', 'licitacao', 'pregão', 'pregao'],
  Outros: [],
};

function detectarTipoAto(texto: string): AtoTipo {
  const lower = texto.toLowerCase();
  for (const tipo of Object.keys(TIPO_PALAVRAS) as AtoTipo[]) {
    for (const palavra of TIPO_PALAVRAS[tipo]) {
      if (lower.includes(palavra.toLowerCase())) return tipo;
    }
  }
  return 'Outros';
}

interface ActsTimelineProps {
  events: EvolutionEvent[];
}

export function ActsTimeline({ events }: ActsTimelineProps) {
  const [isMermaidExpanded, setIsMermaidExpanded] = useState(true);
  const [mermaidReady, setMermaidReady] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [filterTipo, setFilterTipo] = useState<AtoTipo | 'todos'>('todos');
  const mermaidRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const atosEvents = useMemo(
    () => events.filter((e) => e.track === 'atos_contratos'),
    [events]
  );

  const filteredEvents = useMemo(() => {
    if (filterTipo === 'todos') return atosEvents;
    return atosEvents.filter((ev) => detectarTipoAto(ev.summary + ' ' + ev.context) === filterTipo);
  }, [atosEvents, filterTipo]);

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
    if (canvasRef.current) {
      const el = canvasRef.current;
      el.style.setProperty('--mermaid-pan-x', `${panX}px`);
      el.style.setProperty('--mermaid-pan-y', `${panY}px`);
      el.style.setProperty('--mermaid-zoom', zoom.toString());
    }
  }, [panX, panY, zoom]);

  // Sincroniza as CSS Custom Properties no DOM sempre que zoom/pan mudam.
  useEffect(() => {
    updateTransform();
  }, [panX, panY, zoom, updateTransform]);

  const zoomIn = useCallback(() => setZoom((prev) => Math.min(prev + 0.25, 4)), []);
  const zoomOut = useCallback(() => setZoom((prev) => Math.max(prev - 0.25, 0.25)), []);
  const resetZoom = useCallback(() => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
  }, []);

  const fitToScreen = useCallback(() => {
    if (!canvasRef.current || !mermaidRef.current) return;
    const wrapper = canvasRef.current;
    const svg = mermaidRef.current.querySelector('svg');
    if (!svg) return;
    const wrapperRect = wrapper.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    if (svgRect.width <= 0 || svgRect.height <= 0) return;
    const scaleX = (wrapperRect.width - 32) / svgRect.width;
    const scaleY = (wrapperRect.height - 32) / svgRect.height;
    const nextZoom = Math.min(Math.max(Math.min(scaleX, scaleY), 0.25), 4);
    setZoom(nextZoom);
    setPanX(0);
    setPanY(0);
  }, []);

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom((prev) => Math.min(Math.max(prev + delta, 0.25), 4));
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

  const handleMouseUp = useCallback(() => setIsPanning(false), []);
  const handleMouseLeave = useCallback(() => {
    if (!isPanning) return;
    setIsPanning(false);
  }, [isPanning]);

  useEffect(() => {
    const el = viewportRef.current;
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
    if (!mermaidReady || !mermaidRef.current || !isMermaidExpanded) return;
    const container = mermaidRef.current;
    if (!container) return;
    try {
      setIsRendering(true);
      const mermaidDiagram = generateMermaidDiagram(filteredEvents);
      if (!mermaidDiagram || mermaidDiagram.trim().length === 0) {
        container.innerHTML = `
          <div class="govtic-mermaid-empty">
            <div class="govtic-mermaid-empty-icon">
              <svg class="w-12 h-12 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h4 class="govtic-mermaid-empty-title">Nenhum ato cadastrado</h4>
            <p class="govtic-mermaid-empty-desc">
              Nenhum ato, contrato ou decreto encontrado com os filtros atuais.
            </p>
          </div>
        `;
        canvasRef.current?.style.setProperty('--mermaid-pan-x', '0px');
        canvasRef.current?.style.setProperty('--mermaid-pan-y', '0px');
        canvasRef.current?.style.setProperty('--mermaid-zoom', '1');
        setIsRendering(false);
        return;
      }
      const { svg } = await mermaid.render('acts-diagram', mermaidDiagram);
      container.innerHTML = svg;
      setZoom(1);
      setPanX(0);
      setPanY(0);
      updateTransform();
    } catch (err) {
      console.error('Mermaid render error (acts):', err);
    } finally {
      setIsRendering(false);
    }
  }, [filteredEvents, mermaidReady, isMermaidExpanded, updateTransform]);

  useEffect(() => {
    renderMermaid();
  }, [renderMermaid]);

  const TIPO_LABELS: Record<AtoTipo, string> = {
    'Contratos & Adesões': 'Contratos & Adesões',
    'Portarias de Fiscalização': 'Portarias de Fiscalização',
    'Decretos & Normativos': 'Decretos & Normativos',
    'Chamadas Públicas & Atas': 'Chamadas Públicas & Atas',
    Outros: 'Outros',
  };

  return (
    <div className="govtic-card flex flex-col h-full">
      <div className="govtic-card-header p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="govtic-card-header-title">{GOVTIC_TRACK_LABELS.atos_contratos}</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="govtic-mermaid-zoom-percent">{Math.round(zoom * 100)}%</span>
            <div className="govtic-mermaid-controls">
              <button type="button" onClick={zoomOut} className="govtic-btn govtic-btn-ghost" title="Diminuir zoom">
                <ZoomOut className="w-3 h-3" />
              </button>
              <button type="button" onClick={resetZoom} className="govtic-btn govtic-btn-ghost" title="Resetar zoom (100%)">
                <RotateCw className="w-3 h-3" />
              </button>
              <button type="button" onClick={zoomIn} className="govtic-btn govtic-btn-ghost" title="Aumentar zoom">
                <ZoomIn className="w-3 h-3" />
              </button>
              <button type="button" onClick={fitToScreen} className="govtic-btn govtic-btn-ghost" title="Ajustar à tela">
                <Maximize className="w-3 h-3" />
              </button>
              <button onClick={() => setIsMermaidExpanded(!isMermaidExpanded)} className="govtic-btn-ghost text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
                {isMermaidExpanded ? 'Recolher' : 'Expandir'}
              </button>
            </div>
          </div>
        </div>
        <p className="govtic-section-title text-sm text-gray-500 dark:text-gray-400 mt-1">
          Atos administrativos, contratos, decretos e chamadas públicas (separado da estrutura e equipe)
        </p>

        <div className="flex items-center gap-3 mt-3">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Tipo de ato</span>
          <div className="flex gap-1 overflow-x-auto">
            <button
              onClick={() => setFilterTipo('todos')}
              className={cn(
                'px-2 py-1 rounded text-xs font-medium transition-colors',
                filterTipo === 'todos'
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300'
                  : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              )}
            >
              Todos
            </button>
            {(['Contratos & Adesões', 'Portarias de Fiscalização', 'Decretos & Normativos', 'Chamadas Públicas & Atas', 'Outros'] as AtoTipo[]).map((tipo) => (
              <button
                key={tipo}
                onClick={() => setFilterTipo(tipo)}
                className={cn(
                  'px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap',
                  filterTipo === tipo
                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300'
                    : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                )}
              >
                {TIPO_LABELS[tipo]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-hidden relative">
        <div
          ref={viewportRef}
          className={cn(
            'govtic-mermaid-viewport',
            isPanning ? 'cursor-grabbing' : 'cursor-grab'
          )}
          onMouseDown={handleMouseDown}
        >
          <div ref={canvasRef} className="govtic-mermaid-wrapper min-h-[400px]">
            {!isMermaidExpanded || atosEvents.length === 0 ? null : (
              <div ref={mermaidRef} className="govtic-mermaid-canvas w-full h-full" />
            )}
            {isRendering && (
              <div className="govtic-mermaid-rendering">
                <div className="govtic-mermaid-rendering-content">
                  <Loader2 className="govtic-mermaid-rendering-icon" />
                  <p className="govtic-mermaid-rendering-text">Renderizando cronograma...</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="govtic-timeline-list mt-4">
        <div className="govtic-timeline-list-header">
          <span className="govtic-timeline-list-title">Cronograma de Atos</span>
        </div>
        {filteredEvents.length === 0 ? (
          <div className="govtic-empty-state py-6">
            <div className="govtic-empty-state-icon">
              <FileText className="w-10 h-10 text-gray-300 dark:text-gray-600" />
            </div>
            <p className="govtic-empty-state-title">Nenhum ato encontrado com os filtros atuais</p>
          </div>
        ) : (
          <div className="py-2">
            {filteredEvents.map((ev) => (
              <div key={ev.id} className="govtic-event-item">
                <div className="govtic-event-content">
                  <div className="govtic-event-header">
                    <span className={cn('govtic-badge-marco', 'govtic-badge-marco-normativo')}>
                      {detectarTipoAto(ev.summary + ' ' + ev.context)}
                    </span>
                  </div>
                  <p className="govtic-event-summary">{ev.summary}</p>
                  <div className="govtic-event-meta">
                    <span className="text-[10px] text-gray-400">{ev.referenceDate}</span>
                    <span>•</span>
                    <span className="text-[10px] text-gray-400">{ev.documentFilename}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
