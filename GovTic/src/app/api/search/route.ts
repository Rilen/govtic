/**
 * @module app/api/search/route
 *
 * Busca global via searchService. Não chama sql diretamente.
 */

import { NextResponse, NextRequest } from 'next/server';
import { searchGlobal } from '@/lib/services/searchService';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';
    const discipline = searchParams.get('discipline') || 'all';
    const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 100);

    const cacheable = query.trim().length >= 3;
    const cacheControl = cacheable ? 'public, s-maxage=60, stale-while-revalidate=300' : 'no-store';

    if (!query.trim()) {
      return NextResponse.json(
        { query: '', results: [], total: 0, dateRange: { start: null, end: null } },
        { headers: { 'Cache-Control': cacheControl } },
      );
    }

    const result = await searchGlobal({ query, discipline, limit });

    return NextResponse.json(result, { headers: { 'Cache-Control': cacheControl } });
  } catch (error) {
    console.error('Erro na busca:', error);
    return NextResponse.json(
      {
        query: '',
        results: [],
        total: 0,
        dateRange: { start: null, end: null },
        error: 'Erro interno do servidor',
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
