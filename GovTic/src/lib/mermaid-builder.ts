/**
 * @module mermaid-builder
 * 
 * Geração de sintaxe Mermaid (`timeline`) para o diagrama de evolução GOVTIC.
 * 
 * Funcionalidades:
 * - Geração de diagrama timeline a partir de eventos evolutivos
 * - Consolidação/agrupamento de marcos por data e tipo
 * - Limite de nós para evitar overflow do Mermaid
 * - Sanitização rigorosa de caracteres especiais nos rótulos
 * - Formatação de datas para exibição
 */

import type { EvolutionEvent } from '@/types';

const MAX_NODES = 25;
const MAX_SUMMARY_LEN = 60;

/**
 * Extrai o ano de uma string de data (ex.: "2024-03-15" -> "2024").
 */
function extractYear(dateStr: string): string | null {
  const match = dateStr.match(/(\d{4})/);
  return match ? match[1] : null;
}

/**
 * Formata uma string de data para exibição em rótulos do Mermaid.
 * Suporta DD/MM/YYYY, MM/YYYY e YYYY.
 */
function formatDateLabel(dateStr: string): string {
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
}

/**
 * Escapa caracteres que quebram o parser Mermaid timeline.
 * Escapa: :, ;, #, |, ", ', \n, \r, [, ]
 */
function escapeMermaid(text: string): string {
  return text
    .replace(/:/g, '&#58;')       // colon - timeline section/item separator
    .replace(/;/g, '&#59;')       // semicolon - statement terminator
    .replace(/#/g, '&#35;')       // hash - comment marker
    .replace(/\|/g, '&#124;')     // pipe - section separator
    .replace(/"/g, '&quot;')      // double quote
    .replace(/'/g, '&#39;')       // single quote
    .replace(/\n/g, '&#10;')      // newline
    .replace(/\r/g, '&#13;')      // carriage return
    .replace(/\[/g, '&#91;')      // opening bracket
    .replace(/\]/g, '&#93;');     // closing bracket
}

/**
 * Gera sintaxe Mermaid (`timeline`) a partir de eventos evolutivos.
 * 
 * - Consolida eventos duplicados (mesma data + tipo de marco)
 * - Limita a MAX_NODES nós para evitar overflow
 * - Agrupa por ano
 * - Trunca resumos longos
 * - Sanitiza todos os textos inseridos nos nós
 * 
 * Retorna string vazia quando não há eventos.
 */
export function generateMermaidDiagram(events: EvolutionEvent[]): string {
  if (events.length === 0) {
    return '';
  }

  // Agrupar por reference_date + milestone_type para evitar duplicatas
  const grouped: Map<string, EvolutionEvent> = new Map();
  for (const event of events) {
    const key = `${event.referenceDate}|${event.milestoneType}`;
    if (!grouped.has(key)) {
      grouped.set(key, event);
    }
  }

  const consolidatedEvents = Array.from(grouped.values()).slice(0, MAX_NODES);

  const lines: string[] = ['timeline', '    title Evolução GOVTIC'];

  const groupedByYear: Record<string, EvolutionEvent[]> = {};
  for (const event of consolidatedEvents) {
    const year = extractYear(event.referenceDate) || 'Sem data';
    if (!groupedByYear[year]) {
      groupedByYear[year] = [];
    }
    groupedByYear[year].push(event);
  }

  const sortedYears = Object.keys(groupedByYear).sort();

  for (const year of sortedYears) {
    const yearEvents = groupedByYear[year];
    lines.push(`    section ${year}`);

    for (const event of yearEvents) {
      const dateLabel = formatDateLabel(event.referenceDate);
      const entityLabels = event.entities.length > 0 ? ` [${event.entities.join(', ')}]` : '';
      const summary = event.summary.length > MAX_SUMMARY_LEN
        ? event.summary.slice(0, MAX_SUMMARY_LEN - 3) + '...'
        : event.summary;
      const milestoneLabel = `${event.milestoneType}: ${summary}${entityLabels}`;
      lines.push(`      ${dateLabel} : ${escapeMermaid(milestoneLabel)}`);
    }
  }

  return lines.join('\n');
}