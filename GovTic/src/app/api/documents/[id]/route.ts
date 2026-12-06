import { NextResponse, NextRequest } from 'next/server';
import { initDatabase, deleteDocument } from '@/lib/db';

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

    const deleted = await deleteDocument(id);

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Documento não encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Documento excluído com sucesso',
    }, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Erro ao excluir documento:', error);
    return NextResponse.json(
      { success: false, error: 'Erro interno do servidor ao excluir documento' },
      { status: 500 }
    );
  }
}