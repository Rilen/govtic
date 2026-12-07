/**
 * @module app/api/timeline/route
 *
 * Retorna eventos evolutivos e diagrama Mermaid via timelineService.
 * Não chama sql nem generateMermaidDiagram diretamente.
 */

import { NextResponse } from 'next/server';
import { getTimelineData } from '@/lib/services/timelineService';
import type { TimelineResponse } from '@/types';

const CACHE_CONTROL = 'private, no-cache, no-store, must-revalidate';

export async function GET(): Promise<NextResponse<TimelineResponse>> {
  try {
    const { events, mermaidDiagram } = await getTimelineData();

    return NextResponse.json(
      { events, mermaidDiagram },
      { headers: { 'Cache-Control': CACHE_CONTROL } },
    );
  } catch (error) {
    console.error('Erro ao buscar timeline:', error);
    return NextResponse.json(
      { events: [], mermaidDiagram: '' },
      { headers: { 'Cache-Control': CACHE_CONTROL } },
    );
  }
}
