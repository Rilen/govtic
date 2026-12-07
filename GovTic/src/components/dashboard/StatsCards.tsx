'use client';

import { FileText, Hash, BarChart3, Database } from 'lucide-react';
import { cn, formatNumber } from '@/lib/utils';
import type { DashboardStats, DataDiscipline } from '@/types';

interface StatsCardsProps {
  stats: DashboardStats;
  onFilterDiscipline?: (discipline: DataDiscipline) => void;
}

const DISCIPLINE_CONFIG: Record<DataDiscipline, { icon: typeof BarChart3; color: string; bgColor: string }> = {
  'Análise de Dados': { icon: BarChart3, color: 'text-blue-600 dark:text-blue-400', bgColor: 'bg-blue-50 dark:bg-blue-900/20' },
  'Ciência de Dados': { icon: BarChart3, color: 'text-purple-600 dark:text-purple-400', bgColor: 'bg-purple-50 dark:bg-purple-900/20' },
  'Arquitetura de Dados': { icon: Database, color: 'text-orange-600 dark:text-orange-400', bgColor: 'bg-orange-50 dark:bg-orange-900/20' },
  'Engenharia de Dados': { icon: Hash, color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-50 dark:bg-green-900/20' },
};

export function StatsCards({ stats, onFilterDiscipline }: StatsCardsProps) {
  const cards = [
    {
      title: 'Total de PDFs',
      value: formatNumber(stats.totalDocuments),
      icon: FileText,
      color: 'text-indigo-600 dark:text-indigo-400',
      bgColor: 'bg-indigo-50 dark:bg-indigo-900/20',
      isDiscipline: false,
    },
    {
      title: 'Menções GOVTIC',
      value: formatNumber(stats.totalGovticMentions),
      icon: Hash,
      color: 'text-red-600 dark:text-red-400',
      bgColor: 'bg-red-50 dark:bg-red-900/20',
      isDiscipline: false,
    },
    ...Object.entries(stats.disciplineDistribution).map(([discipline, count]) => ({
      title: discipline,
      value: formatNumber(count),
      ...DISCIPLINE_CONFIG[discipline as DataDiscipline],
      isDiscipline: true,
    })),
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
      {cards.map((card, index) => {
        const isDiscipline = card.isDiscipline && !!onFilterDiscipline;
        return (
          <div
            key={index}
            className={cn(
              'rounded-xl p-5 transition-all duration-200 hover:shadow-md cursor-pointer',
              isDiscipline
                ? 'hover:bg-indigo-50 dark:hover:bg-indigo-900/10 border-indigo-100 dark:border-indigo-900/20'
                : 'bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700',
              'group'
            )}
            onClick={() => {
              if (isDiscipline) {
                onFilterDiscipline!(card.title as DataDiscipline);
              }
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && isDiscipline) {
                e.preventDefault();
                onFilterDiscipline!(card.title as DataDiscipline);
              }
            }}
            aria-label={`Filtrar por ${card.title} (${card.value})`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {card.title}
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
                  {card.value}
                </p>
              </div>
              <div className={cn('p-3 rounded-lg', card.bgColor)}>
                <card.icon className={cn('w-6 h-6', card.color)} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}