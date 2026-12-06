import { NextResponse } from 'next/server';
import { getDocuments, getDashboardStats, initDatabase } from '@/lib/db';
import type { DocumentsResponse } from '@/types';

const CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=300';

export async function GET(): Promise<NextResponse<DocumentsResponse>> {
  try {
    await initDatabase();

    const [documents, stats] = await Promise.all([
      getDocuments(),
      getDashboardStats(),
    ]);

    return NextResponse.json({
      documents,
      stats,
    }, {
      headers: {
        'Cache-Control': CACHE_CONTROL,
      },
    });
  } catch (error) {
    console.error('Erro ao buscar documentos:', error);
    return NextResponse.json({
      documents: [],
      stats: { totalDocuments: 0, totalGovticMentions: 0, disciplineDistribution: { 'Análise de Dados': 0, 'Ciência de Dados': 0, 'Arquitetura de Dados': 0, 'Engenharia de Dados': 0 } },
    }, {
      headers: {
        'Cache-Control': CACHE_CONTROL,
      },
    });
  }
}