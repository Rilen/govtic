/**
 * @module lib/domain/classification
 *
 * Classificação de eventos evolutivos nas 3 trilhas (estrutura / equipe /
 * atos_contratos) usando pontuação por palavras-chave.
 *
 * Regras:
 * - Cada trilha recebe uma pontuação baseada em matches de keywords no contexto.
 * - SEM prioridade absoluta para "equipe": a trilha com maior pontuação vence.
 * - Em empate, preferir: atos_contratos > estrutura > equipe.
 */

import type { GovticTrack, MilestoneType } from '@/types';

/** Palavras-chave por trilha para classificação automática. */
export const TRACK_KEYWORDS: Record<GovticTrack, string[]> = {
  estrutura: [
    'criação', 'criacao', 'estrutura', 'estruturação', 'estruturacao',
    'superintendência', 'superintendencia', 'coordenadoria', 'gerência', 'gerencia',
    'núcleo', 'nucleo', 'unidade', 'orgão', 'orgao', 'reorganiza', 'reformulação',
    'reformulacao', 'extingue', 'extincao', 'competência', 'competencia',
    'institui', 'instituicao', 'cgti', 'comitê gestor', 'comite gestor',
  ],
  equipe: [
    'nomeação', 'nomeacao', 'nomear', 'exoneração', 'exoneracao', 'exonerar',
    'designação', 'designacao', 'designar', 'dispensa', 'dispensar',
    'cargo em comissão', 'cargo em comissao', 'função gratificada',
    'funcao gratificada', 'servidor público', 'servidor publico',
    'sm', 'cae', 'cass', 'cne', 'fgda', 'fga', 'fges', 'fg3', 'fg2', 'fg1',
    'portaria gab', 'servidor', 'nomeado', 'exonerado', 'designado',
    'membro', 'membros', 'comitê', 'comite',
  ],
  atos_contratos: [
    'contrato', 'contratação', 'contratacao', 'adesão', 'adesao', 'chamada pública',
    'chamada publica', 'fiscalização', 'fiscalizacao', 'portaria govtic', 'decreto',
    'ata', 'licitação', 'licitacao', 'pregao', 'pregão', 'edital', 'extrato',
  ],
};

/** Ordem de desempate: atos_contratos vence estrutura, que vence equipe. */
const TIE_BREAK_ORDER: GovticTrack[] = [
  'atos_contratos',
  'estrutura',
  'equipe',
];

/**
 * Classifica um evento evolutivo em uma das 3 trilhas com base no resumo/contexto.
 * Usa pontuação por keywords. Em empate, desempate fixo: atos_contratos > estrutura > equipe.
 */
export function classifyTrack(context: string, milestoneType: MilestoneType): GovticTrack {
  const lower = (context + ' ' + milestoneType).toLowerCase();

  // Conta pontuação por trilha
  const scores: Record<GovticTrack, number> = {
    estrutura: 0,
    equipe: 0,
    atos_contratos: 0,
  };

  for (const track of Object.keys(scores) as GovticTrack[]) {
    let score = 0;
    for (const keyword of TRACK_KEYWORDS[track]) {
      const regex = new RegExp(`\\b${keyword.replace(/\s+/g, '\\s+')}\\b`, 'gi');
      const matches = lower.match(regex);
      if (matches) score += matches.length;
    }
    scores[track] = score;
  }

  // Encontra a pontuação máxima
  const maxScore = Math.max(scores.estrutura, scores.equipe, scores.atos_contratos);

  // Se nenhuma keyword matched, padrão é atos_contratos
  if (maxScore === 0) return 'atos_contratos';

  // Candidatos com a pontuação máxima
  const candidates: GovticTrack[] = [];
  for (const track of Object.keys(scores) as GovticTrack[]) {
    if (scores[track] === maxScore) candidates.push(track);
  }

  // Se há um único candidato, retorna ele
  if (candidates.length === 1) return candidates[0];

  // Desempate: ordem fixa atos_contratos > estrutura > equipe
  for (const track of TIE_BREAK_ORDER) {
    if (candidates.includes(track)) return track;
  }

  return 'atos_contratos';
}
