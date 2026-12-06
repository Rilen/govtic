import { NextRequest, NextResponse } from 'next/server';
import { processPdf, validatePdfFile, processExtractedText } from '@/lib/pdf-processor';
import { saveDocument, initDatabase } from '@/lib/db';
import type { UploadResponse, UploadRequest } from '@/types';

export async function POST(request: NextRequest): Promise<NextResponse<UploadResponse>> {
  try {
    await initDatabase();

    const contentType = request.headers.get('content-type') || '';

    // Handle JSON payload (client-side PDF extraction for large files)
    if (contentType.includes('application/json')) {
      const body: UploadRequest = await request.json();

      if (!body.extractedText || !body.fileName) {
        return NextResponse.json(
          { success: false, error: 'Campos obrigatórios ausentes: fileName e extractedText' },
          { status: 400 }
        );
      }

      const processedDoc = processExtractedText(body.extractedText, body.fileName);
      const savedDoc = await saveDocument(processedDoc);

      return NextResponse.json({
        success: true,
        document: savedDoc,
      }, {
        headers: {
          'Cache-Control': 'no-store',
        },
      });
    }

    // Handle multipart/form-data (traditional file upload for small PDFs)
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
      }, {
        headers: {
          'Cache-Control': 'no-store',
        },
      });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Erro interno ao processar o upload';
    console.error('Erro no upload:', errMsg, error);
    return NextResponse.json(
      { success: false, error: errMsg },
      { status: 500 }
    );
  }
}