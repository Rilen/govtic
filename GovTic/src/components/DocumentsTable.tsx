'use client';

import { useState } from 'react';
import { Search, Filter, X, ChevronDown, FileText, Hash, Trash2, AlertTriangle } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import type { ProcessedDocument, DataDiscipline } from '@/types';

interface DocumentsTableProps {
  documents: ProcessedDocument[];
  onDelete?: (id: string) => Promise<void>;
}

const DISCIPLINE_COLORS: Record<DataDiscipline, string> = {
  'Análise de Dados': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  'Ciência de Dados': 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  'Arquitetura de Dados': 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
  'Engenharia de Dados': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
};

const DISCIPLINES: DataDiscipline[] = [
  'Análise de Dados',
  'Ciência de Dados',
  'Arquitetura de Dados',
  'Engenharia de Dados',
];

export function DocumentsTable({ documents, onDelete }: DocumentsTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDiscipline, setSelectedDiscipline] = useState<DataDiscipline | 'all'>('all');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const filteredDocuments = documents.filter(doc => {
    const matchesSearch = doc.filename.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.fullText.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDiscipline = selectedDiscipline === 'all' || 
      doc.occurrences.some(occ => occ.discipline === selectedDiscipline);
    return matchesSearch && matchesDiscipline;
  });

  const toggleRow = (id: string) => {
    setExpandedRow(prev => prev === id ? null : id);
  };

  const handleDelete = async (id: string) => {
    if (onDelete) {
      setDeletingId(id);
      try {
        await onDelete(id);
      } finally {
        setDeletingId(null);
      }
    } else {
      setDeleteConfirmId(id);
    }
  };

  const getDisciplineCounts = (doc: ProcessedDocument) => {
    return Object.entries(doc.disciplineCounts)
      .filter(([, count]) => count > 0)
      .map(([discipline, count]) => ({ discipline: discipline as DataDiscipline, count }));
  };

  if (documents.length === 0) {
    return (
      <div className="text-center py-12">
        <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-1">
          Nenhum documento processado
        </h3>
        <p className="text-gray-500 dark:text-gray-400">
          Faça upload de um PDF contendo o termo GOVTIC para começar
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
      <div className="p-4 border-b border-gray-100 dark:border-gray-700">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por nome do arquivo ou conteúdo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select
              value={selectedDiscipline}
              onChange={(e) => setSelectedDiscipline(e.target.value as DataDiscipline | 'all')}
              className="pl-10 pr-10 py-2 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary appearance-none"
            >
              <option value="all">Todas as áreas</option>
              {DISCIPLINES.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Documento
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Data
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                GOVTIC
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Áreas
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {filteredDocuments.map(doc => (
              <>
                <tr
                  key={doc.id}
                  onClick={() => toggleRow(doc.id)}
                  className={cn(
                    'cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50',
                    expandedRow === doc.id && 'bg-gray-50 dark:bg-gray-700/50'
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-gray-400" />
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white truncate max-w-xs">
                          {doc.filename}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {doc.fullText.length} caracteres
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300 whitespace-nowrap">
                    {formatDate(doc.uploadDate)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300 text-sm font-medium">
                      <Hash className="w-3.5 h-3.5" />
                      {doc.govticCount}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {getDisciplineCounts(doc).map(({ discipline, count }) => (
                        <span
                          key={discipline}
                          className={cn(
                            'inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium',
                            DISCIPLINE_COLORS[discipline]
                          )}
                        >
                          {count}
                        </span>
                      ))}
                      {Object.values(doc.disciplineCounts).every(c => c === 0) && (
                        <span className="px-2 py-1 rounded-full text-xs text-gray-500 bg-gray-100 dark:bg-gray-700">
                          Sem classificação
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center gap-1">
                      <ChevronDown
                        className={cn(
                          'w-5 h-5 text-gray-400 cursor-pointer hover:text-gray-600 dark:hover:text-gray-300 transition-transform',
                          expandedRow === doc.id && 'rotate-180'
                        )}
                      />
                      {deletingId === doc.id ? (
                        <div className="flex items-center gap-1 text-red-500 animate-pulse">
                          <AlertTriangle className="w-3 h-3" />
                        </div>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(doc.id);
                          }}
                          className="w-5 h-5 text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                          title="Excluir documento"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                {deleteConfirmId === doc.id && (
                  <tr>
                    <td colSpan={5} className="px-4 py-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
                          <div>
                            <p className="text-sm font-medium text-gray-900 dark:text-white">
                              Excluir documento {doc.filename}?
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              Esta ação também removerá todos os marcos evolutivos e ocorrências associadas. Não pode ser desfeita.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmId(null);
                            }}
                            className="px-4 py-2 text-xs font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                          >
                            Cancelar
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmId(null);
                              handleDelete(doc.id);
                            }}
                            disabled={deletingId === doc.id}
                            className="px-4 py-2 text-xs font-medium text-white bg-red-600 dark:bg-red-700 rounded hover:bg-red-700 dark:hover:bg-red-600 transition-colors disabled:opacity-50"
                          >
                            {deletingId === doc.id ? 'Excluindo...' : 'Confirmar'}
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
                {expandedRow === doc.id && (
                  <tr>
                    <td colSpan={5} className="px-4 py-4 bg-gray-50 dark:bg-gray-700/30">
                      <div className="space-y-3">
                        {doc.occurrences.length > 0 ? (
                          doc.occurrences.map((occ, index) => (
                            <div
                              key={index}
                              className={cn(
                                'p-3 rounded-lg border-l-4',
                                DISCIPLINE_COLORS[occ.discipline].replace('bg-', 'bg-').replace('text-', 'border-')
                              )}
                            >
                              <div className="flex items-start gap-2">
                                <span className={cn(
                                  'px-2 py-0.5 rounded text-xs font-medium uppercase',
                                  DISCIPLINE_COLORS[occ.discipline]
                                )}>
                                  {occ.discipline}
                                </span>
                                <div className="flex-1">
                                  {/* Formatar linhas com pipe (tabelas) de forma legível */}
                                  {occ.context.includes('|') ? (
                                    <div className="text-sm text-gray-700 dark:text-gray-300 font-mono whitespace-pre-line">
                                      {occ.context.split('\n').map((line, li) => (
                                        <div key={li} className="mb-1">
                                          {line.includes('|') ? (
                                            line.split('|').map((cell, ci) => (
                                              <span key={ci} className="block">
                                                {ci > 0 && <span className="text-gray-500"> • </span>}
                                                {cell.trim()}
                                              </span>
                                            ))
                                          ) : (
                                            line
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-sm text-gray-700 dark:text-gray-300 flex-1 whitespace-pre-line">
                                      {occ.context}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="text-gray-500 dark:text-gray-400 text-center py-4">
                            Nenhuma ocorrência de GOVTIC encontrada neste documento
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      {filteredDocuments.length === 0 && documents.length > 0 && (
        <div className="p-8 text-center">
          <X className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <p className="text-gray-500 dark:text-gray-400">
            Nenhum documento encontrado com os filtros atuais
          </p>
        </div>
      )}
    </div>
  );
}