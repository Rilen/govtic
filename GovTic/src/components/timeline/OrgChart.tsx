'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileText, ZoomIn, ZoomOut, RotateCw, Maximize } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { EvolutionEvent } from '@/types';
import {
  GOVTIC_ORG_TREE,
  GOVTIC_ORG_BY_ID,
  GOVTIC_TRACK_COLORS,
  type GovticOrgUnit,
} from '@/lib/domain';

interface OrgChartProps {
  events: EvolutionEvent[];
  onNodeSelect?: (unit: GovticOrgUnit) => void;
}

export function OrgChart({ events, onNodeSelect }: OrgChartProps) {
  const [selectedUnit, setSelectedUnit] = useState<GovticOrgUnit | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const orgRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<HTMLUListElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  // Eventos por trilha
  const estruturaEvents = useMemo(
    () => events.filter((e) => e.track === 'estrutura'),
    [events]
  );
  const equipeEvents = useMemo(
    () => events.filter((e) => e.track === 'equipe'),
    [events]
  );

  // Ocupantes por sigla de unidade (eventos de equipe que mencionam a sigla)
  const ocupantesPorUnidade = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const unit of GOVTIC_ORG_TREE) {
      const nomes: string[] = [];
      for (const ev of equipeEvents) {
        if (ev.context.includes(unit.sigla) || ev.summary.includes(unit.sigla)) {
          const nome = ev.summary.split(' - ')[0] || ev.summary;
          if (!nomes.includes(nome)) nomes.push(nome);
        }
      }
      map[unit.id] = nomes;
    }
    return map;
  }, [equipeEvents]);

  // Histórico normativo por sigla (eventos de estrutura)
  const historicoPorUnidade = useMemo(() => {
    const map: Record<string, EvolutionEvent[]> = {};
    for (const unit of GOVTIC_ORG_TREE) {
      map[unit.id] = estruturaEvents.filter(
        (ev) => ev.context.includes(unit.sigla) || ev.summary.includes(unit.sigla)
      );
    }
    return map;
  }, [estruturaEvents]);

  const updateTransform = useCallback(() => {
    if (orgRef.current) {
      const el = orgRef.current;
      el.style.setProperty('--org-pan-x', `${panX}px`);
      el.style.setProperty('--org-pan-y', `${panY}px`);
      el.style.setProperty('--org-zoom', zoom.toString());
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
    if (!orgRef.current || !treeRef.current) return;
    const wrapper = orgRef.current;
    const tree = treeRef.current;
    const wrapperRect = wrapper.getBoundingClientRect();
    const treeRect = tree.getBoundingClientRect();
    if (treeRect.width <= 0 || treeRect.height <= 0) return;
    const scaleX = (wrapperRect.width - 32) / treeRect.width;
    const scaleY = (wrapperRect.height - 32) / treeRect.height;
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

  const MAX_OCUPANTES_VISIVEIS = 3;

  const rootUnit = GOVTIC_ORG_BY_ID['GOVTIC'];

  // Mapa de filhos por unidade pai (construído da árvore oficial)
  const childrenMap = useMemo(() => {
    const map: Record<string, GovticOrgUnit[]> = {};
    for (const unit of GOVTIC_ORG_TREE) {
      if (unit.parentId) {
        if (!map[unit.parentId]) map[unit.parentId] = [];
        map[unit.parentId].push(unit);
      }
    }
    return map;
  }, []);

  const renderSubtree = (unit: GovticOrgUnit) => {
    const ocupantes = ocupantesPorUnidade[unit.id] || [];
    const isSelected = selectedUnit?.id === unit.id;
    const nivelClass = `govtic-org-node-nivel-${unit.nivel}`;
    const children = childrenMap[unit.id] || [];
    const hasChildren = children.length > 0;

    return (
      <div key={unit.id} className="govtic-org-subtree flex flex-col items-center">
        <div
          className={cn(
            'focus-visible-govtic',
            'govtic-org-node',
            nivelClass,
            isSelected && 'ring-2 ring-primary bg-gray-50 dark:bg-gray-700/50'
          )}
          onClick={() => {
            setSelectedUnit(unit);
            onNodeSelect?.(unit);
          }}
          role="button"
          tabIndex={0}
          aria-label={unit.nome}
        >
          <span className="govtic-org-sigla">{unit.sigla}</span>
          <span className="truncate max-w-[220px]">{unit.nome}</span>
          {ocupantes.length > 0 && (
            <div className="govtic-org-ocupantes">
              {ocupantes.slice(0, MAX_OCUPANTES_VISIVEIS).map((nome, i) => (
                <span key={i} className="govtic-org-ocupante-item">
                  {i > 0 && ', '}
                  {nome}
                </span>
              ))}
              {ocupantes.length > MAX_OCUPANTES_VISIVEIS && (
                <span className="govtic-org-ocupante-mais"> +{ocupantes.length - MAX_OCUPANTES_VISIVEIS} mais</span>
              )}
            </div>
          )}
        </div>
        {hasChildren && (
          <div className="govtic-org-children">
            {children.map((child) => (
              <div key={child.id} className="govtic-org-child">
                <div className="govtic-org-child-line" />
                {renderSubtree(child)}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const detalhes = selectedUnit
    ? {
        ocupantes: ocupantesPorUnidade[selectedUnit.id] || [],
        historico: historicoPorUnidade[selectedUnit.id] || [],
      }
    : null;

  return (
    <div className="flex flex-col h-full">
      <div className="govtic-card-header p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="govtic-card-header-title">Organograma Estrutural GOVTIC</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="govtic-mermaid-zoom-percent">{Math.round(zoom * 100)}%</span>
            <div className="govtic-org-controls">
              <button type="button" onClick={zoomOut} className="govtic-btn govtic-org-zoom-btn" title="Diminuir zoom">
                <ZoomOut className="w-3 h-3" />
              </button>
              <button type="button" onClick={resetZoom} className="govtic-btn govtic-org-zoom-btn" title="Resetar zoom (100%)">
                <RotateCw className="w-3 h-3" />
              </button>
              <button type="button" onClick={zoomIn} className="govtic-btn govtic-org-zoom-btn" title="Aumentar zoom">
                <ZoomIn className="w-3 h-3" />
              </button>
              <button type="button" onClick={fitToScreen} className="govtic-btn govtic-org-zoom-btn" title="Ajustar à tela">
                <Maximize className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
        <p className="govtic-section-title text-sm text-gray-500 dark:text-gray-400 mt-1">
          Estrutura organizacional com ocupantes e atos normativos por unidade
        </p>
      </div>

      <div className="flex-1 overflow-hidden relative">
        <div ref={viewportRef} className={cn('govtic-org-viewport', isPanning ? 'cursor-grabbing' : 'cursor-grab')} onMouseDown={handleMouseDown}>
          <div ref={orgRef} className="govtic-org-wrapper">
            <ul ref={treeRef} className="govtic-org-tree">
              {rootUnit ? renderSubtree(rootUnit) : null}
            </ul>
          </div>
        </div>
      </div>

      {detalhes && (
        <div className="govtic-org-details mt-4">
          <div className="govtic-org-details-header">
            <span
              className={cn('govtic-org-details-badge', GOVTIC_TRACK_COLORS.estrutura)}
            >
              Estrutura
            </span>
            <h4 className="govtic-org-details-title">{selectedUnit?.nome}</h4>
            <p className="govtic-org-details-sub">{selectedUnit?.sigla} • Nível {selectedUnit?.nivel}</p>
          </div>
          <div className="govtic-org-details-section">
            <span className="govtic-org-details-section-title">Ocupantes / Nomeações</span>
            {detalhes.ocupantes.length > 0 ? (
              <ul className="govtic-org-details-list">
                {detalhes.ocupantes.map((nome, i) => (
                  <li key={i}>{nome}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-400 dark:text-gray-500">Nenhum nomeado identificado nesta unidade.</p>
            )}
          </div>
          <div className="govtic-org-details-section">
            <span className="govtic-org-details-section-title">Histórico Normativo</span>
            {detalhes.historico.length > 0 ? (
              <ul className="govtic-org-details-list">
                {detalhes.historico.map((ev, i) => (
                  <li key={i}>
                    {ev.summary} ({ev.documentFilename})
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-400 dark:text-gray-500">Sem atos normativos vinculados.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
