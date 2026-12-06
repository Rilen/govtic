'use client';

import { useCallback, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { FileText, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProcessedDocument, UploadResponse, UploadRequest } from '@/types';
import {
  extractTextFromPdf,
} from '@/lib/client-pdf-extractor';

interface UploadZoneProps {
  onUploadComplete?: (docs: ProcessedDocument[]) => void;
  disabled?: boolean;
}

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB client-side limit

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

  const cancelUpload = useCallback((fileName: string) => {
    setUploads(prev => prev.filter(u => u.file.name !== fileName));
  }, []);

  const clearHistory = useCallback(() => {
    setUploads([]);
  }, []);


  return (
    <div
      {...getRootProps()}
      className={cn(
        'govtic-upload-zone',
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
          'govtic-upload-zone-icon',
          isProcessing ? 'animate-spin text-primary' : 'text-gray-400 bg-gray-100 dark:bg-gray-700'
        )}>
          <Loader2 className={cn('w-8 h-8', isProcessing && 'animate-spin')} />
        </div>

        <div className="space-y-2">
          <p className={cn(
            'govtic-upload-zone-message',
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
            <div className="govtic-upload-summary">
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
                <div key={idx} className="flex items-center gap-2 text-xs text-red-500 dark:text-red-400 truncate">
                  <span>{u.file.name}: {u.error}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      cancelUpload(u.file.name);
                    }}
                    className="text-red-400 hover:text-red-600 dark:hover:text-red-300 underline underline-offset-4"
                    aria-label={`Remover ${u.file.name} da fila`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button
                onClick={clearHistory}
                className="mt-2 text-xs font-medium text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Limpar histórico da sessão
              </button>
            </div>
          )}

          {totalCount > 0 && !isProcessing && errorCount === 0 && completedCount > 0 && (
            <button
              onClick={clearHistory}
              className="mt-2 text-xs font-medium text-gray-600 dark:text-gray-400 hover:underline flex items-center gap-1"
            >
              <X className="w-3 h-3" /> Limpar histórico da sessão
            </button>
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