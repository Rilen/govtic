import { NextRequest, NextResponse } from 'next/server';
import { processPdf, validatePdfFile } from '@/lib/pdf-processor';
import { saveDocument, initDatabase } from '@/lib/db';
import type { UploadResponse } from '@/types';

export async function POST(request: NextRequest): Promise<NextResponse<UploadResponse>> {
  try {
    await initDatabase();

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'Nenhum arquivo enviado' },
        { status: 400 }
      );
    }

    const validation = validatePdfFile(file);
    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const processedDoc = await processPdf(buffer, file.name);
    const savedDoc = await saveDocument(processedDoc);

    return NextResponse.json({
      success: true,
      document: savedDoc,
    });
  } catch (error) {
    console.error('Erro no upload:', error);
    return NextResponse.json(
      { success: false, error: 'Erro interno do servidor ao processar o PDF' },
      { status: 500 }
    );
  }
}