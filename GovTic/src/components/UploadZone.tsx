'use client';

import { useCallback, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { FileText, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProcessedDocument, UploadResponse, UploadRequest } from '@/types';

interface UploadZoneProps {
  onUploadComplete?: (docs: ProcessedDocument[]) => void;
  disabled?: boolean;
}

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB client-side limit
const GOVTIC_REGEX = /GOVTIC/gi;

// Dynamically import pdfjs-dist to avoid webpack worker issues
async function loadPdfJs() {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // Serve worker locally to avoid CDN 404 errors
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  return pdfjsLib;
}

function normalizeWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// Remove cabeçalho/rodapé repetitivo do Jornal Oficial (ex.: "Ed. n.º XXXX ... Jornal Oficial Município de Rio das Ostras")
function removePageHeaderFooter(text: string): string {
  return text.replace(
    /Ed\.\s*n\.º\s*\d+[^\n]*Jornal Oficial[^\n]*[\n\r]+/gi,
    ''
  );
}

// Junta janelas sobrepostas ou próximas (gap < 600 chars) em um único bloco
function mergeWindows(windows: Array<{ start: number; end: number }>, gapThreshold = 600): Array<{ start: number; end: number }> {
  if (windows.length === 0) return [];
  windows.sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [{ ...windows[0] }];
  for (let i = 1; i < windows.length; i++) {
    const last = merged[merged.length - 1];
    if (windows[i].start - last.end <= gapThreshold) {
      last.end = Math.max(last.end, windows[i].end);
    } else {
      merged.push({ ...windows[i] });
    }
  }
  return merged;
}

function extractGovticWindows(text: string, windowSize = 300): string {
  const cleanedText = removePageHeaderFooter(text);
  const govticRegex = /GOVTIC/gi;
  const windows: Array<{ start: number; end: number }> = [];
  let match;

  while ((match = govticRegex.exec(cleanedText)) !== null) {
    const start = Math.max(0, match.index - windowSize);
    const end = Math.min(cleanedText.length, match.index + windowSize);
    windows.push({ start, end });
  }

  if (windows.length === 0) return '';

  const merged = mergeWindows(windows, 600);

  const blocks: string[] = [];
  for (const { start, end } of merged) {
    let block = cleanedText.slice(start, end).trim();
    // Expandir até fronteira de palavra/frase mais próxima
    const spaceBefore = block.lastIndexOf(' ', Math.min(50, block.length));
    if (spaceBefore > 0 && spaceBefore < block.length - 10) {
      block = block.slice(spaceBefore + 1);
    }
    const spaceAfter = block.indexOf(' ', Math.max(block.length - 50, 0));
    if (spaceAfter > 0) {
      block = block.slice(0, spaceAfter);
    }
    blocks.push(block);
  }

  return blocks.join('\n\n---\n\n');
}

interface TextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function sortTextItemsByPosition(items: TextItem[], pageWidth: number): string {
  // Agrupar itens por linha (tolerância vertical de 3px)
  const rows: TextItem[][] = [];
  const rowTolerance = 3;

  for (const item of items) {
    let placed = false;
    for (const row of rows) {
      const rowY = row[0].y;
      if (Math.abs(item.y - rowY) <= rowTolerance) {
        row.push(item);
        placed = true;
        break;
      }
    }
    if (!placed) {
      rows.push([item]);
    }
  }

  // Ordenar linhas por y (topo para baixo)
  rows.sort((a, b) => a[0].y - b[0].y);

  // Detectar layout de 2 colunas
  const midX = pageWidth * 0.48;
  const leftColItems: TextItem[] = [];
  const rightColItems: TextItem[] = [];
  const fullWidthItems: TextItem[] = [];

  for (const row of rows) {
    const rowItems = [...row].sort((a, b) => a.x - b.x);
    const leftItems = rowItems.filter(it => it.x < midX);
    const rightItems = rowItems.filter(it => it.x >= midX);

    // Se a linha tem itens em ambas as metades significativas, é 2 colunas
    if (leftItems.length > 0 && rightItems.length > 0) {
      leftColItems.push(...leftItems);
      rightColItems.push(...rightItems);
    } else {
      fullWidthItems.push(...rowItems);
    }
  }

  const isTwoColumns = leftColItems.length > 0 && rightColItems.length > 0 &&
    leftColItems.length > fullWidthItems.length * 0.5;

  let orderedItems: TextItem[] = [];

  if (isTwoColumns) {
    // Ler coluna esquerda de cima para baixo, depois coluna direita
    orderedItems = [...leftColItems.sort((a, b) => a.y - b.y || a.x - b.x),
                    ...rightColItems.sort((a, b) => a.y - b.y || a.x - b.x)];
  } else {
    // Leitura normal linha a linha
    orderedItems = fullWidthItems.sort((a, b) => a.y - b.y || a.x - b.x);
  }

  return orderedItems.map(it => it.str).join(' ');
}

function deshifenizar(text: string): string {
  // Junta palavras divididas por hífen no fim de linha (ex.: "publi-\nco" -> "publico")
  return text.replace(/-\s+/g, '');
}

async function extractTextFromPdf(file: File, onProgress?: (progress: { page: number; total: number; govticCount: number }) => void): Promise<{ fullText: string; govticCount: number; govticWindows: string }> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;

  let fullText = '';
  let govticCount = 0;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const pageWidth = viewport.width;
    const textContent = await page.getTextContent();
    const items = textContent.items as unknown as TextItem[];

    const pageText = sortTextItemsByPosition(items, pageWidth);

    if (pageText.trim()) {
      fullText += pageText + '\n';

      const regex = new RegExp(GOVTIC_REGEX);
      while (regex.exec(pageText) !== null) {
        govticCount++;

        if (onProgress) {
          onProgress({ page: pageNum, total: totalPages, govticCount });
        }
      }
    }
  }

  const normalizedText = normalizeWhitespace(fullText);
  const deshifenizedText = deshifenizar(normalizedText);
  // Extrair janelas de contexto do texto bruto (preservando quebras de linha)
  const govticWindows = extractGovticWindows(fullText);

  return {
    fullText: deshifenizedText,
    govticCount,
    govticWindows,
  };
}

interface UploadProgress {
  file: File;
  status: 'pending' | 'extracting' | 'uploading' | 'success' | 'error';
  page: number;
  totalPages: number;
  govticCount: number;
  error?: string;
  document?: ProcessedDocument;
}

export function UploadZone({ onUploadComplete, disabled = false }: UploadZoneProps) {
  const [uploads, setUploads] = useState<UploadProgress[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const processFileQueue = useCallback(async (files: File[]) => {
    if (isProcessing) return;
    setIsProcessing(true);

    const newUploads: UploadProgress[] = files.map(file => ({
      file,
      status: 'pending',
      page: 0,
      totalPages: 0,
      govticCount: 0,
    }));

    setUploads(prev => [...prev, ...newUploads]);

    const processedDocs: ProcessedDocument[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const uploadIndex = uploads.length + i;

      // Validate file type
      if (file.type !== 'application/pdf') {
        setUploads(prev => prev.map((u, idx) => idx === uploadIndex ? { ...u, status: 'error', error: 'Não é um PDF' } : u));
        continue;
      }

      // Validate file size (50 MB client-side limit)
      if (file.size > MAX_FILE_SIZE) {
        setUploads(prev => prev.map((u, idx) => idx === uploadIndex ? { ...u, status: 'error', error: `Excede 50 MB` } : u));
        continue;
      }

      // Extract text client-side using pdf.js
      setUploads(prev => prev.map((u, idx) => idx === uploadIndex ? { ...u, status: 'extracting', page: 1 } : u));

      try {
        const { fullText, govticCount, govticWindows } = await extractTextFromPdf(file, (p) => {
          setUploads(prev => prev.map((u, idx) => idx === uploadIndex ? { ...u, page: p.page, totalPages: p.total, govticCount: p.govticCount } : u));
        });

        if (govticCount === 0) {
          setUploads(prev => prev.map((u, idx) => idx === uploadIndex ? { ...u, status: 'error', error: 'Sem menção GOVTIC' } : u));
          continue;
        }

        setUploads(prev => prev.map((u, idx) => idx === uploadIndex ? { ...u, status: 'uploading', govticCount } : u));

        // Send JSON payload to server (lightweight, avoids 413 error)
        // extractedText contém apenas janelas de contexto ao redor de GOVTIC (poucos KB)
        const uploadRequest: UploadRequest = {
          fileName: file.name,
          fileSize: file.size,
          totalPages: 0,
          extractedText: govticWindows || fullText,
        };

        const response = await fetch('/api/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(uploadRequest),
        });

        const result: UploadResponse = await response.json();

        if (!result.success) {
          throw new Error(result.error || 'Erro no upload');
        }

        const doc = result.document!;
        setUploads(prev => prev.map((u, idx) => idx === uploadIndex ? { ...u, status: 'success', document: doc } : u));
        processedDocs.push(doc);
      } catch (err) {
        setUploads(prev => prev.map((u, idx) => idx === uploadIndex ? { ...u, status: 'error', error: err instanceof Error ? err.message : 'Erro desconhecido' } : u));
      }
    }

    setIsProcessing(false);

    // Notify parent with all successfully processed documents
    if (processedDocs.length > 0 && onUploadComplete) {
      onUploadComplete(processedDocs);
    }
  }, [onUploadComplete, isProcessing, uploads.length]);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    await processFileQueue(acceptedFiles);
  }, [processFileQueue]);

  const { getRootProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    disabled,
  });

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      processFileQueue(files);
      // Reset input to allow selecting the same files again
      e.target.value = '';
    }
  }, [processFileQueue]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  const completedCount = uploads.filter(u => u.status === 'success').length;
  const errorCount = uploads.filter(u => u.status === 'error').length;
  const totalCount = uploads.length;

  return (
    <div
      {...getRootProps()}
      className={cn(
        'relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200',
        'bg-gray-50 dark:bg-gray-800',
        isDragActive && 'border-primary bg-primary/5',
        isProcessing && 'opacity-80 pointer-events-none',
        disabled && 'opacity-50 cursor-not-allowed'
      )}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label="Área de upload de PDFs"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={handleFileInputChange}
        className="sr-only"
      />

      <div className="space-y-4">
        <div className={cn(
          'inline-flex items-center justify-center w-16 h-16 rounded-full mx-auto transition-colors',
          isProcessing ? 'animate-spin text-primary' : 'text-gray-400 bg-gray-100 dark:bg-gray-700'
        )}>
          <Loader2 className={cn('w-8 h-8', isProcessing && 'animate-spin')} />
        </div>

        <div className="space-y-2">
          <p className={cn(
            'text-lg font-medium',
            isProcessing ? 'text-primary' : 'text-gray-700 dark:text-gray-300'
          )}>
            {isProcessing ? 'Processando arquivos...' : 'Arraste PDFs aqui ou clique para selecionar'}
          </p>

          {isProcessing && (
            <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
              {uploads.filter(u => u.status === 'uploading' || u.status === 'extracting').map(u => (
                <div key={u.file.name}>
                  {u.file.name}: {u.govticCount} ocorrência{u.govticCount !== 1 ? 's' : ''}
                </div>
              ))}
            </div>
          )}

          {totalCount > 0 && !isProcessing && (
            <div className="flex items-center justify-between px-4 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg text-sm">
              <span className="text-gray-600 dark:text-gray-400">{totalCount} arquivo{totalCount !== 1 ? 's' : ''}</span>
              <span className="text-green-600 dark:text-green-400 font-medium">{completedCount} enviado{completedCount !== 1 ? 's' : ''}</span>
              {errorCount > 0 && (
                <span className="text-red-600 dark:text-red-400 font-medium">{errorCount} com erro</span>
              )}
            </div>
          )}

          {totalCount > 0 && !isProcessing && completedCount === 0 && errorCount === totalCount && (
            <p className="text-sm text-red-600 dark:text-red-400">
              Nenhum arquivo foi enviado com sucesso
            </p>
          )}

          {totalCount > 0 && !isProcessing && errorCount > 0 && (
            <div className="space-y-1 mt-2">
              <p className="text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wider mb-1">
                Erros:
              </p>
              {uploads.filter(u => u.status === 'error').map((u, idx) => (
                <div key={idx} className="text-xs text-red-500 dark:text-red-400 truncate">
                  {u.file.name}: {u.error}
                </div>
              ))}
            </div>
          )}

          {isProcessing === false && totalCount === 0 && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Suporta arquivos PDF de até 50 MB. A extração é feita localmente no navegador.
            </p>
          )}

          {isProcessing === false && totalCount === 0 && (
            <div className="flex items-center justify-center gap-2 text-xs text-gray-400">
              <FileText className="w-3 h-3" />
              <span>PDF</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}