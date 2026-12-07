/**
 * @module app/api/documents/[id]/route
 *

 * Deleta um documento via documentService.
 */

import { NextResponse, NextRequest } from 'next/server';
import { removeDocument } from '@/lib/services/documentService';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID do documento não fornecido' },
        { status: 400 },
      );
    }

    const deleted = await removeDocument(id);

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Documento não encontrado' },
        { status: 404 },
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
      { status: 500 },
    );
  }
}
