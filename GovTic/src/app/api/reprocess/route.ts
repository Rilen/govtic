import { NextResponse } from 'next/server';
import { reprocessAllDocuments, initDatabase } from '@/lib/db';

export async function POST(): Promise<NextResponse> {
  try {
    await initDatabase();
    const result = await reprocessAllDocuments();
    
    return NextResponse.json({
      success: true,
      processed: result.processed,
      events: result.events,
    }, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Erro no reprocessamento:', error);
    return NextResponse.json(
      { success: false, processed: 0, events: 0, error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}