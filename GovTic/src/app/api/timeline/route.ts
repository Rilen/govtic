import { NextResponse } from 'next/server';
import { getTimelineData, initDatabase } from '@/lib/db';
import type { TimelineResponse } from '@/types';

const CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=300';

export async function GET(): Promise<NextResponse<TimelineResponse>> {
  try {
    await initDatabase();
    const { events, mermaidDiagram } = await getTimelineData();
    
    return NextResponse.json({
      events,
      mermaidDiagram,
    }, {
      headers: {
        'Cache-Control': CACHE_CONTROL,
      },
    });
  } catch (error) {
    console.error('Erro ao buscar timeline:', error);
    return NextResponse.json({
      events: [],
      mermaidDiagram: 'timeline\n    title Evolução GOVTIC\n    section Sem dados\n      Nenhum evento : Banco de dados não configurado',
    }, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  }
}