'use client';

import { useCallback, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ProcessedDocument, UploadResponse } from '@/types';

interface UploadZoneProps {
  onUploadComplete?: (doc: ProcessedDocument) => void;
  disabled?: boolean;
}

export function UploadZone({ onUploadComplete, disabled = false }: UploadZoneProps) {
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    
    const file = acceptedFiles[0];
    setUploadStatus('uploading');
    setErrorMessage('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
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
      setErrorMessage(err instanceof Error ? err.message : 'Erro desconhecido');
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
    uploading: { icon: Loader2, label: 'Processando PDF...', variant: 'loading' },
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
          uploadStatus === 'uploading' && 'animate-spin text-primary',
          uploadStatus === 'success' && 'text-green-500 bg-green-100 dark:bg-green-900/30',
          uploadStatus === 'error' && 'text-red-500 bg-red-100 dark:bg-red-900/30',
          uploadStatus === 'idle' && 'text-gray-400 bg-gray-100 dark:bg-gray-700'
        )}>
          <Icon className={cn('w-8 h-8', uploadStatus === 'uploading' && 'animate-spin')} />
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
          
          {uploadStatus === 'idle' && (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Suporta apenas arquivos PDF (máx. 10MB)
            </p>
          )}
        </div>

        {uploadStatus === 'idle' && (
          <div className="flex items-center justify-center gap-2 text-xs text-gray-400">
            <FileText className="w-3 h-3" />
            <span>PDF</span>
          </div>
        )}
      </div>
    </div>
  );
}