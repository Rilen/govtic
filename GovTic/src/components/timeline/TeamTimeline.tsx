'use client';

import { useMemo, useState } from 'react';
import { FileText, Filter, Search, User, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { EvolutionEvent } from '@/types';
import { GOVTIC_ORG_TREE, GOVTIC_ORG_BY_ID } from '@/lib/domain';
import { GOVTIC_TRACK_LABELS } from '@/types';

type NomeacaoAcao = 'Nomeação' | 'Designação' | 'Exoneração' | 'Dispensa';

const ACOES: NomeacaoAcao[] = ['Nomeação', 'Designação', 'Exoneração', 'Dispensa'];

const ACAO_PALAVRAS: Record<NomeacaoAcao, string[]> = {
  Nomeação: ['nomeia', 'nomeação', 'nomeacao'],
  Designação: ['designa', 'designação', 'designacao'],
  Exoneração: ['exonera', 'exoneração', 'exoneracao'],
  Dispensa: ['dispensa'],
};

function detectarAcao(texto: string): NomeacaoAcao | null {
  const lower = texto.toLowerCase();
  for (const acao of ACOES) {
    for (const palavra of ACAO_PALAVRAS[acao]) {
      if (lower.includes(palavra)) return acao;
    }
  }
  return null;
}

function detectarUnidadeSigla(texto: string): string | null {
  for (const unit of GOVTIC_ORG_TREE) {
    if (texto.includes(unit.sigla)) return unit.sigla;
  }
  return null;
}

interface TeamTimelineProps {
  events: EvolutionEvent[];
}

export function TeamTimeline({ events }: TeamTimelineProps) {
  const equipeEvents = useMemo(
    () => events.filter((e) => e.track === 'equipe'),
    [events]
  );

  const [filterUnidade, setFilterUnidade] = useState<string>('todas');
  const [filterAcao, setFilterAcao] = useState<NomeacaoAcao | 'todas'>('todas');
  const [searchTerm, setSearchTerm] = useState('');

  const filtered = useMemo(() => {
    return equipeEvents.filter((ev) => {
      const nomeacoes = ev.nomeacoes;
      const acao = nomeacoes?.[0]?.acao || detectarAcao(ev.context);
      const unidade = nomeacoes?.[0]?.unidadeSigla || detectarUnidadeSigla(ev.context);

      const matchUnidade =
        filterUnidade === 'todas' || unidade === filterUnidade;
      const matchAcao =
        filterAcao === 'todas' || acao === filterAcao;
      const matchBusca =
        !searchTerm ||
        ev.summary.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ev.context.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ev.documentFilename.toLowerCase().includes(searchTerm.toLowerCase()) ||
        nomeacoes?.some((n) =>
          n.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (n.matriculaCpf || '').toLowerCase().includes(searchTerm.toLowerCase())
        );

      return matchUnidade && matchAcao && matchBusca;
    });
  }, [equipeEvents, filterUnidade, filterAcao, searchTerm]);

  return (
    <div className="govtic-card flex flex-col h-full">
      <div className="govtic-card-header p-4">
        <div className="flex items-center gap-2">
          <User className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h3 className="govtic-card-header-title">{GOVTIC_TRACK_LABELS.equipe}</h3>
        </div>
        <p className="govtic-section-title text-sm text-gray-500 dark:text-gray-400 mt-1">
          Nomeações, designações, exonerações e dispensas por unidade da GOVTIC
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
          <div className="relative">
            <Search className="govtic-search-icon" />
            <input
              type="text"
              placeholder="Buscar nome ou matrícula..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="govtic-search-input"
            />
          </div>
          <div className="relative">
            <Filter className="govtic-search-icon" />
            <select
              value={filterUnidade}
              onChange={(e) => setFilterUnidade(e.target.value)}
              className="govtic-select"
            >
              <option value="todas">Todas unidades</option>
              {GOVTIC_ORG_TREE.map((u: typeof GOVTIC_ORG_TREE[number]) => (
                <option key={u.id} value={u.sigla}>
                  {u.sigla} — {u.nome.split('(')[0].trim()}
                </option>
              ))}
            </select>
          </div>
          <div className="relative">
            <Filter className="govtic-search-icon" />
            <select
              value={filterAcao}
              onChange={(e) => setFilterAcao(e.target.value as NomeacaoAcao | 'todas')}
              className="govtic-select"
            >
              <option value="todas">Todas ações</option>
              {ACOES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <span className="govtic-badge-count">
              <FileText className="w-3.5 h-3.5" />
              {filtered.length}
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {filtered.length === 0 ? (
          <div className="govtic-empty-state py-8">
            <div className="govtic-empty-state-icon">
              <User className="w-10 h-10 text-gray-300 dark:text-gray-600" />
            </div>
            <h3 className="govtic-empty-state-title">Nenhuma movimentação de equipe encontrada</h3>
            <p className="govtic-empty-state-desc">
              Ajuste os filtros de unidade, ação ou busca para localizar nomeações.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {filtered.map((ev) => {
              const nomeacoes = ev.nomeacoes;
              const acao = nomeacoes?.[0]?.acao || detectarAcao(ev.context);
              const unidadeSigla =
                nomeacoes?.[0]?.unidadeSigla || detectarUnidadeSigla(ev.context);
              const unidade = GOVTIC_ORG_BY_ID[unidadeSigla || ''];
              const nomeServidor = nomeacoes?.[0]?.nome || '';
              const matriculaCpf = nomeacoes?.[0]?.matriculaCpf || '';
              const cargoFuncao = nomeacoes?.[0]?.cargoFuncao || '';
              return (
                <li key={ev.id} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center mt-0.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                      {acao ? acao[0] : '•'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {acao && (
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded text-[10px] font-medium uppercase',
                              acao === 'Nomeação' && 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-300',
                              acao === 'Designação' && 'bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300',
                              acao === 'Exoneração' && 'bg-orange-100 text-orange-700 dark:bg-orange-900/20 dark:text-orange-300',
                              acao === 'Dispensa' && 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-300'
                            )}
                          >
                            {acao}
                          </span>
                        )}
                        {unidadeSigla && (
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{unidadeSigla}</span>
                        )}
                        <span className="ml-auto text-[10px] text-gray-400">
                          {ev.referenceDate}
                        </span>
                      </div>
                      {nomeServidor ? (
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate md:max-w-[320px]">
                          {nomeServidor}
                        </p>
                      ) : (
                        <p className="text-sm text-gray-700 dark:text-gray-300 truncate md:max-w-[320px]">
                          {ev.summary}
                        </p>
                      )}
                      {matriculaCpf || cargoFuncao ? (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate md:max-w-[320px]">
                          {matriculaCpf ? `${matriculaCpf} • ` : ''}{cargoFuncao}
                        </p>
                      ) : null}
                      <div className="flex items-center gap-2 text-[10px] text-gray-400 mt-1">
                        {unidade && (
                          <span>
                            <ChevronRight className="w-3 h-3" /> {unidade.nome.split('(')[0].trim()}
                          </span>
                        )}
                        <span>•</span>
                        <span>{ev.documentFilename}</span>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
