import { NextResponse } from 'next/server';
import { getTimelineData, initDatabase } from '@/lib/db';
import type { TimelineResponse } from '@/types';

export async function GET(): Promise<NextResponse<TimelineResponse>> {
  try {
    await initDatabase();
    const { events, mermaidDiagram } = await getTimelineData();
    
    return NextResponse.json({
      events,
      mermaidDiagram,
    });
  } catch (error) {
    console.error('Erro ao buscar timeline:', error);
    return NextResponse.json({
      events: [],
      mermaidDiagram: 'timeline\n    title Evolução GOVTIC\n    section Sem dados\n      Nenhum evento : Banco de dados não configurado',
    });
  }
}