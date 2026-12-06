'use client';

/**
 * @module client-pdf-extractor
 * 
 * Extração espacial consciente de colunas de PDFs via pdf.js no navegador.
 * 
 * Funcionalidades:
 * - Leitura de PDFs client-side via pdfjs-dist/legacy
 * - Detecção automática de layout de 2 colunas (organograma/tabelas)
 * - Ordenação espacial de TextItem por coordenadas (x, y) do transform
 * - Deshifenização de palavras divididas no fim de linha
 * - Extração de janelas de contexto ao redor de "GOVTIC" com fusão de blocos sobrepostos
 * - Remoção de cabeçalho/rodapé do Jornal Oficial
 */

const GOVTIC_REGEX = /GOVTIC/gi;

/**
 * Carrega pdf.js dinamicamente para evitar problemas de webpack worker.
 * O worker é servido localmente de /pdf.worker.min.mjs para evitar 404 no CDN.
 */
async function loadPdfJs() {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  return pdfjsLib;
}

/**
 * Normaliza espaços em branco: converte quebras de linha e tabs em espaços,
 * colapsa múltiplos espaços em um único.
 */
function normalizeWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Remove cabeçalho/rodapé repetitivo do Jornal Oficial (ex.: "Ed. n.º XXXX ... Jornal Oficial Município de Rio das Ostras").
 */
function removePageHeaderFooter(text: string): string {
  return text.replace(
    /Ed\.\s*n\.º\s*\d+[^\n]*Jornal Oficial[^\n]*[\n\r]+/gi,
    ''
  );
}

/**
 * Junta janelas de contexto sobrepostas ou próximas (gap < 600 chars) em um único bloco.
 */
function mergeWindows(
  windows: Array<{ start: number; end: number }>,
  gapThreshold = 600
): Array<{ start: number; end: number }> {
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

/**
 * Extrai janelas de contexto ao redor de cada ocorrência de "GOVTIC", mesclando
 * janelas sobrepostas e expandindo até fronteiras de palavra/frase.
 */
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

/**
 * Interface para um item de texto extraído pelo pdf.js com coordenadas.
 */
interface TextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Ordena itens de texto por posição espacial, detectando automaticamente
 * layout de 2 colunas. Lê coluna esquerda primeiro, depois coluna direita.
 */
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
    orderedItems = [
      ...leftColItems.sort((a, b) => a.y - b.y || a.x - b.x),
      ...rightColItems.sort((a, b) => a.y - b.y || a.x - b.x),
    ];
  } else {
    // Leitura normal linha a linha
    orderedItems = fullWidthItems.sort((a, b) => a.y - b.y || a.x - b.x);
  }

  return orderedItems.map(it => it.str).join(' ');
}

/**
 * Junta palavras divididas por hífen no fim de linha (ex.: "publi-\nco" -> "publico").
 */
function deshifenizar(text: string): string {
  return text.replace(/-\s+/g, '');
}

/**
 * Extrai texto de um PDF usando pdf.js no navegador, com ordenação espacial
 * consciente de colunas e detecção de ocorrências de GOVTIC.
 */
async function extractTextFromPdf(
  file: File,
  onProgress?: (progress: { page: number; total: number; govticCount: number }) => void
): Promise<{
  fullText: string;
  govticCount: number;
  govticWindows: string;
}> {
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

export { extractTextFromPdf, loadPdfJs, normalizeWhitespace, deshifenizar, extractGovticWindows };
export type { TextItem };