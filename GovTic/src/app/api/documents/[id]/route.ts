import { NextResponse, NextRequest } from 'next/server';
import { neon } from '@neondatabase/serverless';
import { initDatabase } from '@/lib/db';

const sql = neon(process.env.DATABASE_URL!);

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    await initDatabase();

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID do documento não fornecido' },
        { status: 400 }
      );
    }

    // Delete document (ON DELETE CASCADE will remove occurrences and evolution_events)
    const result = await sql`
      DELETE FROM documents
      WHERE id = ${id}
      RETURNING id, filename
    `;

    if (result.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Documento não encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Documento excluído com sucesso',
      deletedDocument: result[0],
    });
  } catch (error) {
    console.error('Erro ao excluir documento:', error);
    return NextResponse.json(
      { success: false, error: 'Erro interno do servidor ao excluir documento' },
      { status: 500 }
    );
  }
}