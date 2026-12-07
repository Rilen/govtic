/**
 * @module app/api/upload/route
 *
 * Recebe texto já extraído no cliente (pdf.js) e delega o processamento
 * ao documentService. Não chama sql nem pdf-parse diretamente.
 */

import { NextRequest, NextResponse } from 'next/server';
import { processAndSaveDocument } from '@/lib/services/documentService';
import type { UploadResponse, UploadRequest } from '@/types';

export async function POST(request: NextRequest): Promise<NextResponse<UploadResponse>> {
  try {
    const contentType = request.headers.get('content-type') || '';

    // JSON payload (cliente já extraiu o texto via pdf.js)
    if (contentType.includes('application/json')) {
      const body: UploadRequest = await request.json();

      if (!body.extractedText || !body.fileName) {
        return NextResponse.json(
          { success: false, error: 'Campos obrigatórios ausentes: fileName e extractedText' },
          { status: 400 },
        );
      }

      const document = await processAndSaveDocument(body.fileName, body.extractedText);

      return NextResponse.json(
        { success: true, document },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    // multipart/form-data (arquivo + texto extraído pelo cliente)
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const extractedText = (formData.get('extractedText') as string) || '';

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'Nenhum arquivo enviado' },
        { status: 400 },
      );
    }

    if (!extractedText) {
      return NextResponse.json(
        { success: false, error: 'extractedText é obrigatório (extraído client-side via pdf.js)' },
        { status: 400 },
      );
    }

    const document = await processAndSaveDocument(file.name, extractedText);

    return NextResponse.json(
      { success: true, document },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Erro interno ao processar o upload';
    console.error('Erro no upload:', errMsg, error);
    return NextResponse.json(
      { success: false, error: errMsg },
      { status: 500 },
    );
  }
}
