'use client';

import { useCallback, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProcessedDocument, UploadResponse, UploadRequest } from '@/types';

interface UploadZoneProps {
  onUploadComplete?: (doc: ProcessedDocument) => void;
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
    .replace(/\n/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function deshifenizar(text: string): string {
  // Junta palavras divididas por hífen no fim de linha (ex.: "publi-\nco" -> "publico")
  return text.replace(/-\s+/g, '');
}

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

export function UploadZone({ onUploadComplete, disabled = false }: UploadZoneProps) {
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'extracting' | 'uploading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [progress, setProgress] = useState<{ page: number; total: number; govticCount: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];

    // Validate file type
    if (file.type !== 'application/pdf') {
      setUploadStatus('error');
      setErrorMessage('O arquivo deve ser um PDF');
      return;
    }

    // Validate file size (50 MB client-side limit)
    if (file.size > MAX_FILE_SIZE) {
      setUploadStatus('error');
      setErrorMessage(`O arquivo excede o limite de 50 MB (${(file.size / (1024 * 1024)).toFixed(1)} MB)`);
      return;
    }

    setUploadStatus('extracting');
    setErrorMessage('');
    setProgress(null);

    try {
      // Extract text client-side using pdf.js
      const { fullText, govticCount, govticWindows } = await extractTextFromPdf(file, (p) => {
        setProgress(p);
      });

      if (govticCount === 0) {
        setUploadStatus('error');
        setErrorMessage('Nenhuma menção a GOVTIC encontrada neste documento');
        return;
      }

      setUploadStatus('uploading');
      setProgress(null);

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

      setUploadStatus('success');
      if (result.document && onUploadComplete) {
        onUploadComplete(result.document);
      }
    } catch (err) {
      setUploadStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Erro desconhecido ao processar o PDF');
    }
  }, [onUploadComplete]);

  const { getRootProps, getInputProps, isDragReject, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    disabled,
    noClick: false,
    noKeyboard: false,
  });

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  const statusConfig = {
    idle: { icon: Upload, label: 'Arraste um PDF aqui ou clique para selecionar', variant: 'default' },
    extracting: { icon: Loader2, label: 'Extraindo texto no navegador...', variant: 'loading' },
    uploading: { icon: Loader2, label: 'Enviando dados para o servidor...', variant: 'loading' },
    success: { icon: CheckCircle, label: 'PDF processado com sucesso!', variant: 'success' },
    error: { icon: AlertCircle, label: `Erro: ${errorMessage}`, variant: 'error' },
  };

  const currentStatus = statusConfig[uploadStatus];
  const Icon = currentStatus.icon;

  return (
    <div
      {...getRootProps()}
      className={cn(
        'relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200',
        'bg-gray-50 dark:bg-gray-800',
        isDragActive && 'border-primary bg-primary/5',
        isDragReject && 'border-red-500 bg-red-50 dark:bg-red-900/20',
        disabled && 'opacity-50 cursor-not-allowed',
        uploadStatus === 'success' && 'border-green-500 bg-green-50 dark:bg-green-900/20',
        uploadStatus === 'error' && 'border-red-500 bg-red-50 dark:bg-red-900/20'
      )}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label="Área de upload de PDF"
    >
      <input {...getInputProps()} ref={fileInputRef} className="sr-only" />

      <div className="space-y-4">
        <div className={cn(
          'inline-flex items-center justify-center w-16 h-16 rounded-full mx-auto transition-colors',
          (uploadStatus === 'extracting' || uploadStatus === 'uploading') && 'animate-spin text-primary',
          uploadStatus === 'success' && 'text-green-500 bg-green-100 dark:bg-green-900/30',
          uploadStatus === 'error' && 'text-red-500 bg-red-100 dark:bg-red-900/30',
          uploadStatus === 'idle' && 'text-gray-400 bg-gray-100 dark:bg-gray-700'
        )}>
          <Icon className={cn('w-8 h-8', (uploadStatus === 'extracting' || uploadStatus === 'uploading') && 'animate-spin')} />
        </div>

        <div className="space-y-2">
          <p className={cn(
            'text-lg font-medium',
            uploadStatus === 'error' && 'text-red-600 dark:text-red-400',
            uploadStatus === 'success' && 'text-green-600 dark:text-green-400',
            uploadStatus !== 'error' && uploadStatus !== 'success' && 'text-gray-700 dark:text-gray-300'
          )}>
            {currentStatus.label}
          </p>

          {progress && (
            <div className="space-y-1">
              <p className="text-sm text-primary dark:text-primary">
                Página {progress.page} de {progress.total} • {progress.govticCount} ocorrência{progress.govticCount !== 1 ? 's' : ''} de GOVTIC encontrada{progress.govticCount !== 1 ? 's' : ''}
              </p>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5">
                <div
                  className="bg-primary h-1.5 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min((progress.page / progress.total) * 100, 100)}%` }}
                />
              </div>
            </div>
          )}

          {uploadStatus === 'idle' && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Suporta arquivos PDF de até 50 MB. A extração é feita localmente no navegador.
            </p>
          )}

          {uploadStatus === 'idle' && (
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