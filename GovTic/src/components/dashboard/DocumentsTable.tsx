'use client';

import { Fragment, useState } from 'react';
import { Search, Filter, X, ChevronDown, FileText, Hash, Trash2, AlertTriangle } from 'lucide-react';
import { cn, formatDate } from '@/lib/utils';
import type { ProcessedDocument, DataDiscipline } from '@/types';
import { DISCIPLINES } from '@/lib/domain';

const DISCIPLINE_COLORS: Record<DataDiscipline, string> = {
  'Análise de Dados': 'govtic-badge-disciplina-analise',
  'Ciência de Dados': 'govtic-badge-disciplina-ciencia',
  'Arquitetura de Dados': 'govtic-badge-disciplina-arquitetura',
  'Engenharia de Dados': 'govtic-badge-disciplina-engenharia',
};

const DISCIPLINE_BORDER_COLORS: Record<DataDiscipline, string> = {
  'Análise de Dados': 'govtic-badge-disciplina-border-analise',
  'Ciência de Dados': 'govtic-badge-disciplina-border-ciencia',
  'Arquitetura de Dados': 'govtic-badge-disciplina-border-arquitetura',
  'Engenharia de Dados': 'govtic-badge-disciplina-border-engenharia',
};

interface DocumentsTableProps {
  documents: ProcessedDocument[];
  onDelete?: (id: string) => Promise<void>;
  onDeleteSelected?: (ids: string[]) => Promise<void>;
  selectedDiscipline?: DataDiscipline | 'all';
  onDisciplineChange?: (discipline: DataDiscipline | 'all') => void;
}

export function DocumentsTable({ documents, onDelete, onDeleteSelected, selectedDiscipline: selectedDisciplineProp, onDisciplineChange }: DocumentsTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDiscipline, setSelectedDiscipline] = useState<DataDiscipline | 'all'>('all');
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const activeDiscipline = selectedDisciplineProp ?? selectedDiscipline;

  const handleDisciplineChange = (discipline: DataDiscipline | 'all') => {
    setSelectedDiscipline(discipline);
    onDisciplineChange?.(discipline);
  };

  const filteredDocuments = documents.filter(doc => {
    const matchesSearch = doc.filename.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.fullText.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDiscipline = activeDiscipline === 'all' ||
      doc.occurrences.some(occ => occ.discipline === activeDiscipline);
    return matchesSearch && matchesDiscipline;
  });

  const isAllSelected = filteredDocuments.length > 0 && filteredDocuments.every(doc => selectedIds.has(doc.id));

  const toggleRow = (id: string) => {
    setExpandedRow(prev => prev === id ? null : id);
  };

  const toggleRowSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredDocuments.map(doc => doc.id)));
    }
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

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0 || !onDeleteSelected) return;
    if (!window.confirm(`Excluir ${selectedIds.size} documento(s) selecionado(s)? Esta ação não pode ser desfeita.`)) return;
    setDeletingId('batch');
    try {
      await onDeleteSelected([...selectedIds]);
      setSelectedIds(new Set());
    } finally {
      setDeletingId(null);
    }
  };

  const getDisciplineCounts = (doc: ProcessedDocument) => {
    return Object.entries(doc.disciplineCounts)
      .filter(([, count]) => count > 0)
      .map(([discipline, count]) => ({ discipline: discipline as DataDiscipline, count }));
  };

  if (documents.length === 0) {
    return (
      <div className="govtic-empty-state">
        <div className="govtic-empty-state-icon">
          <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600" />
        </div>
        <h3 className="govtic-empty-state-title">Nenhum documento processado</h3>
        <p className="govtic-empty-state-desc">
          Faça upload de um PDF contendo o termo GOVTIC para começar
        </p>
      </div>
    );
  }

  return (
      <div className="govtic-card">
        <div className="govtic-card-header">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={toggleSelectAll}
                disabled={filteredDocuments.length === 0}
                className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-indigo-600 dark:text-indigo-400 focus:ring-indigo-500"
              />
              {selectedIds.size > 0 && (
                <span className="text-sm text-gray-600 dark:text-gray-300">
                  {selectedIds.size} selecionado{selectedIds.size !== 1 ? 's' : ''}
                </span>
              )}
            </div>
            <div className="relative flex-1">
              <Search className="govtic-search-icon" />
              <input
                type="text"
                placeholder="Buscar por nome do arquivo ou conteúdo..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="govtic-search-input"
              />
            </div>
            <div className="relative">
              <Filter className="govtic-search-icon" />
              <select
                value={activeDiscipline}
                onChange={(e) => handleDisciplineChange(e.target.value as DataDiscipline | 'all')}
                className="govtic-select"
              >
                <option value="all">Todas as áreas</option>
                {DISCIPLINES.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            {selectedIds.size > 0 && (
              <button
                onClick={handleDeleteSelected}
                disabled={deletingId === 'batch'}
                className="govtic-btn govtic-btn-danger px-3 py-1.5 text-sm"
              >
                {deletingId === 'batch' ? 'Excluindo...' : `Excluir ${selectedIds.size} selecionado${selectedIds.size !== 1 ? 's' : ''}`}
              </button>
            )}
          </div>
        </div>

      <div className="govtic-table">
        <table className="govtic-table-table">
          <thead className="govtic-table-thead">
            <tr>
              {selectedIds.size > 0 && (
                <th className="govtic-table-th w-8">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                    disabled={filteredDocuments.length === 0}
                    className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-indigo-600 dark:text-indigo-400 focus:ring-indigo-500"
                  />
                </th>
              )}
              <th className="govtic-table-th">Documento</th>
              <th className="govtic-table-th">Data</th>
              <th className="govtic-table-th">GOVTIC</th>
              <th className="govtic-table-th">Áreas</th>
              <th className="govtic-table-th govtic-table-cell-right">Ações</th>
            </tr>
          </thead>
          <tbody className="govtic-table-tbody">
            {filteredDocuments.map(doc => (
              <Fragment key={doc.id}>
                <tr
                  onClick={() => toggleRow(doc.id)}
                  className={cn(
                    'govtic-table-row',
                    expandedRow === doc.id && 'govtic-table-row.expanded'
                  )}
                >
                  {selectedIds.size > 0 && (
                    <td className="govtic-table-cell w-8">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(doc.id)}
                        onChange={(e) => {
                          e.stopPropagation();
                          toggleRowSelection(doc.id);
                        }}
                        className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-indigo-600 dark:text-indigo-400 focus:ring-indigo-500"
                      />
                    </td>
                  )}
                  <td className="govtic-table-cell">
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
                  <td className="govtic-table-cell text-gray-600 dark:text-gray-300 whitespace-nowrap">
                    {formatDate(doc.uploadDate)}
                  </td>
                  <td className="govtic-table-cell">
                    <span className="govtic-badge-count">
                      <Hash className="w-3.5 h-3.5" />
                      {doc.govticCount}
                    </span>
                  </td>
                  <td className="govtic-table-cell">
                    <div className="flex flex-wrap gap-1">
                      {getDisciplineCounts(doc).map(({ discipline, count }) => (
                        <span
                          key={discipline}
                          className={cn(
                            'govtic-badge-disciplina',
                            DISCIPLINE_COLORS[discipline]
                          )}
                        >
                          {count}
                        </span>
                      ))}
                      {Object.values(doc.disciplineCounts).every(c => c === 0) && (
                        <span className="govtic-badge-sem-classificacao">
                          Sem classificação
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="govtic-table-cell govtic-table-cell-right">
                    <div className="flex items-center gap-1">
                      <ChevronDown
                        className={cn(
                          'w-5 h-5 text-gray-400 cursor-pointer hover:text-gray-600 dark:hover:text-gray-300 transition-colors',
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
                          className="govtic-btn govtic-btn-ghost text-gray-400 hover:text-red-500 dark:hover:text-red-400"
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
                    <td colSpan={6} className="px-4 py-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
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
                            className="govtic-btn govtic-btn-ghost text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded hover:bg-gray-200 dark:hover:bg-gray-600"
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
                            className="govtic-btn govtic-btn-danger"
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
                    <td colSpan={6} className="px-4 py-4 bg-gray-50 dark:bg-gray-700/30">
                      <div className="space-y-3">
                        {doc.occurrences.length > 0 ? (
                          doc.occurrences.map((occ, index) => (
                              <div
                                key={index}
                                className={cn(
                                  'govtic-occurrence-card',
                                  DISCIPLINE_BORDER_COLORS[occ.discipline]
                                )}
                              >
                              <div className="govtic-occurrence-header">
                                <span
                                  className={cn(
                                    'px-2 py-0.5 rounded text-xs font-medium uppercase',
                                    DISCIPLINE_COLORS[occ.discipline]
                                  )}
                                >
                                  {occ.discipline}
                                </span>
                                <div className="flex-1">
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
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {filteredDocuments.length === 0 && documents.length > 0 && (
        <div className="govtic-empty-state">
          <X className="govtic-empty-state-icon" />
          <p className="govtic-empty-state-desc">
            Nenhum documento encontrado com os filtros atuais
          </p>
        </div>
      )}
    </div>
  );
}