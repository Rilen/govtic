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
  // Use CDN worker to avoid bundling issues
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '4.8.69'}/pdf.worker.min.js`;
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

function extractGovticContext(text: string, position: number, windowSize = 300): string {
  const start = Math.max(0, position - windowSize);
  const end = Math.min(text.length, position + windowSize);
  return text.slice(start, end).trim();
}

function classifyContext(context: string): string {
  const lowerContext = context.toLowerCase();
  const keywords: Record<string, string[]> = {
    'Análise de Dados': ['análise de dados', 'analise de dados', 'data analysis', 'analítica', 'analytics', 'business intelligence', 'bi', 'relatórios', 'dashboards', 'kpi', 'métricas', 'visualização', 'visualizacao', 'estatística', 'estatistica', 'etl', 'data warehouse'],
    'Ciência de Dados': ['ciência de dados', 'ciencia de dados', 'data science', 'machine learning', 'ml', 'aprendizado de máquina', 'aprendizado de maquina', 'deep learning', 'redes neurais', 'nlp', 'processamento de linguagem natural', 'computer vision', 'visão computacional', 'visao computacional', 'tensorflow', 'pytorch', 'scikit-learn', 'keras'],
    'Arquitetura de Dados': ['arquitetura de dados', 'data architecture', 'data mesh', 'data fabric', 'data lake', 'data warehouse', 'data lakehouse', 'modelagem de dados', 'governança de dados', 'governanca de dados', 'data governance', 'qualidade de dados', 'data quality', 'master data management', 'mdm', 'metadados', 'metadata', 'catálogo de dados', 'catalogo de dados', 'data catalog', 'lgpd', 'gdpr', 'privacidade', 'segurança de dados', 'seguranca de dados'],
    'Engenharia de Dados': ['engenharia de dados', 'data engineering', 'pipeline', 'pipelines', 'etl', 'elt', 'airflow', 'spark', 'hadoop', 'kafka', 'streaming', 'databricks', 'snowflake', 'bigquery', 'redshift', 'athena', 'glue', 'dbt', 'data build tool', 'docker', 'kubernetes', 'k8s', 'infrastructure as code', 'iac', 'terraform'],
  };

  let bestMatch = 'Análise de Dados';
  let maxScore = 0;

  for (const [discipline, words] of Object.entries(keywords)) {
    let score = 0;
    for (const word of words) {
      const regex = new RegExp(word.replace(/\s+/g, '\\s+'), 'gi');
      const matches = lowerContext.match(regex);
      if (matches) {
        score += matches.length;
      }
    }
    if (score > maxScore) {
      maxScore = score;
      bestMatch = discipline;
    }
  }

  return bestMatch;
}

async function extractTextFromPdf(file: File, onProgress?: (progress: { page: number; total: number; govticCount: number }) => void): Promise<{ fullText: string; govticCount: number; occurrences: Array<{ context: string; position: number; discipline: string }> }> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;

  let fullText = '';
  let govticCount = 0;
  const occurrences: Array<{ context: string; position: number; discipline: string }> = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const items = textContent.items as unknown as { str: string }[];
    const pageText = items
      .filter((item): item is { str: string } => 'str' in item)
      .map((item) => item.str)
      .join(' ')
      .trim();

    if (pageText) {
      const pageStart = fullText.length;
      fullText += pageText + '\n';

      // Find GOVTIC occurrences in this page
      const regex = new RegExp(GOVTIC_REGEX);
      let match;
      while ((match = regex.exec(pageText)) !== null) {
        const position = pageStart + match.index;
        const context = extractGovticContext(pageText, match.index);
        const discipline = classifyContext(context);

        govticCount++;
        occurrences.push({
          context,
          position,
          discipline,
        });

        if (onProgress) {
          onProgress({ page: pageNum, total: totalPages, govticCount });
        }
      }
    }
  }

  const normalizedText = normalizeWhitespace(fullText);

  return {
    fullText: normalizedText,
    govticCount,
    occurrences,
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
      const { fullText, govticCount } = await extractTextFromPdf(file, (p) => {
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
      const uploadRequest: UploadRequest = {
        fileName: file.name,
        fileSize: file.size,
        totalPages: 0, // Will be set by server if needed
        extractedText: fullText,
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