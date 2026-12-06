'use client';

import { useEffect, useState, useRef } from 'react';
import mermaid from 'mermaid';
import { Search, Timeline as TimelineIcon, Database, FileText } from 'lucide-react';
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
  const mermaidRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (mermaidReady && mermaidRef.current) {
      const renderMermaid = async () => {
        const container = mermaidRef.current;
        if (!container) return;
        try {
          if (!mermaidDiagram || mermaidDiagram.trim().length === 0) {
            container.innerHTML = `
              <div class="text-center text-gray-500 dark:text-gray-400 py-8">
                <p>Nenhum diagrama disponível. Configure o DATABASE_URL no Vercel para ativar a trajetória evolutiva.</p>
              </div>
            `;
            return;
          }
          const { svg } = await mermaid.render('mermaid-diagram', mermaidDiagram);
          container.innerHTML = svg;
        } catch (err) {
          console.error('Mermaid render error:', err);
          container.innerHTML = `
              <div class="text-center text-gray-500 dark:text-gray-400 py-8 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-4">
                <p>Erro ao renderizar diagrama Mermaid. Verifique a configuração do banco de dados.</p>
                <pre class="text-xs text-gray-400 mt-2 overflow-x-auto">${mermaidDiagram.slice(0, 500)}</pre>
              </div>
            `;
        }
      };
      renderMermaid();
    }
  }, [mermaidDiagram, mermaidReady]);

  const filteredEvents = events.filter(event => {
    const matchesSearch = event.summary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      event.extractedDateText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      event.entities.some(e => e.toLowerCase().includes(searchTerm.toLowerCase())) ||
      event.context.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDiscipline = selectedDiscipline === 'all' || event.discipline === selectedDiscipline;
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
              {DISCIPLINES.map(d => (
                <option key={d} value={d}>{d}</option>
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
        {/* Mermaid Diagram Section */}
        <div className={`p-4 border-b border-gray-100 dark:border-gray-700 overflow-y-auto ${isMermaidExpanded ? 'flex-1' : 'h-0 opacity-0 pointer-events-none transition-all duration-300'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-600 dark:text-gray-300 uppercase tracking-wider">
              Diagrama de Evolução (Mermaid)
            </span>
            <button
              onClick={() => setIsMermaidExpanded(!isMermaidExpanded)}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {isMermaidExpanded ? 'Recolher' : 'Expandir'}
            </button>
          </div>
          <div
            ref={mermaidRef}
            className="w-full h-full min-h-[400px] bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4 overflow-auto"
          >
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
              <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                Renderizando diagrama...
              </div>
            )}
          </div>
        </div>

        {/* Chronological List Section */}
        <div className={`h-0 overflow-y-auto bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 ${!isMermaidExpanded ? 'flex-1' : 'opacity-0 pointer-events-none transition-all duration-300'}`}>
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