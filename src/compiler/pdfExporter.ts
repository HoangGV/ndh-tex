import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type ExportFormat = 'pdf' | 'png' | 'jpg' | 'svg';
export type ExportDpi = 150 | 300 | 600;

export interface PdfDocumentInfo {
  numPages: number;
  pages: Array<{
    pageNumber: number;
    widthPt: number;
    heightPt: number;
  }>;
}

export interface ExportOptions {
  pdfBytes: Uint8Array;
  format: ExportFormat;
  pageNumbers: number[];
  dpi: ExportDpi;
  jpgQuality: number; // 0.65 - 1.0
  autoCrop: boolean;
  transparentBackground: boolean;
  stitchVertical: boolean;
  baseFileName: string;
}

export interface ExportArtifact {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  widthPx?: number;
  heightPx?: number;
}

export function slugifyExportName(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return normalized || 'ndh-tex-tai-lieu';
}

/**
 * Phân tích chuỗi chọn trang dạng "1, 3-5" thành danh sách số trang hợp lệ tăng dần.
 */
export function parsePageRangeExpression(expr: string, totalPages: number): number[] {
  const trimmed = expr.trim();
  if (!trimmed) {
    return Array.from({length: totalPages}, (_, idx) => idx + 1);
  }
  const set = new Set<number>();
  for (const token of trimmed.split(',')) {
    const part = token.trim();
    if (!part) continue;
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (rangeMatch) {
      const a = Math.max(1, Math.min(totalPages, Number(rangeMatch[1])));
      const b = Math.max(1, Math.min(totalPages, Number(rangeMatch[2])));
      const start = Math.min(a, b);
      const end = Math.max(a, b);
      for (let p = start; p <= end; p++) set.add(p);
    } else if (/^\d+$/.test(part)) {
      const p = Number(part);
      if (p >= 1 && p <= totalPages) set.add(p);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export async function inspectPdfDocument(pdfBytes: Uint8Array): Promise<PdfDocumentInfo> {
  const copy = new Uint8Array(pdfBytes.byteLength);
  copy.set(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({data: copy});
  const doc = await loadingTask.promise;
  try {
    const pages: PdfDocumentInfo['pages'] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const vp = page.getViewport({scale: 1});
      pages.push({
        pageNumber: p,
        widthPt: vp.width,
        heightPt: vp.height,
      });
    }
    return {numPages: doc.numPages, pages};
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

/**
 * Vẽ một trang PDF ra canvas ở độ phân giải mong muốn (DPI) hoặc kích thước cố định.
 */
async function renderPdfPageToCanvas(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  transparentBackground: boolean
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({scale});
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không khởi tạo được khung vẽ 2D để xuất ảnh.');
  }

  if (!transparentBackground) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const renderTask = page.render({
    canvasContext: ctx,
    canvas,
    viewport,
    background: transparentBackground ? 'rgba(0,0,0,0)' : 'rgb(255,255,255)',
  });
  await renderTask.promise;
  return canvas;
}

/**
 * Cắt tự động lề trắng/trong suốt xung quanh nội dung thực của trang.
 */
export function autoCropCanvas(
  source: HTMLCanvasElement,
  paddingPx: number,
  transparentBackground: boolean
): HTMLCanvasElement {
  const ctx = source.getContext('2d');
  if (!ctx) return source;

  const {width, height} = source;
  const imgData = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const i = rowOffset + x * 4;
      const r = imgData[i];
      const g = imgData[i + 1];
      const b = imgData[i + 2];
      const a = imgData[i + 3];

      const isBlank = transparentBackground
        ? a <= 8
        : a <= 8 || (r >= 248 && g >= 248 && b >= 248);

      if (!isBlank) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return source;
  }

  const cropX = Math.max(0, minX - paddingPx);
  const cropY = Math.max(0, minY - paddingPx);
  const cropW = Math.min(width - cropX, maxX - minX + 1 + paddingPx * 2);
  const cropH = Math.min(height - cropY, maxY - minY + 1 + paddingPx * 2);

  const out = document.createElement('canvas');
  out.width = Math.max(1, cropW);
  out.height = Math.max(1, cropH);
  const outCtx = out.getContext('2d');
  if (!outCtx) return source;

  if (!transparentBackground) {
    outCtx.fillStyle = '#ffffff';
    outCtx.fillRect(0, 0, out.width, out.height);
  }
  outCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  return out;
}

function stitchCanvasesVertically(
  canvases: HTMLCanvasElement[],
  gapPx: number,
  transparentBackground: boolean
): HTMLCanvasElement {
  if (canvases.length === 1) return canvases[0];
  const maxWidth = Math.max(...canvases.map((c) => c.width));
  const totalHeight =
    canvases.reduce((sum, c) => sum + c.height, 0) + gapPx * (canvases.length - 1);

  const out = document.createElement('canvas');
  out.width = maxWidth;
  out.height = totalHeight;
  const ctx = out.getContext('2d');
  if (!ctx) return canvases[0];

  if (!transparentBackground) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
  }

  let y = 0;
  for (const c of canvases) {
    const x = Math.floor((maxWidth - c.width) / 2);
    ctx.drawImage(c, x, y);
    y += c.height + gapPx;
  }
  return out;
}

async function canvasToBytes(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg',
  quality?: number
): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), mimeType, quality)
  );
  if (!blob) {
    throw new Error('Không thể mã hoá ảnh từ khung vẽ.');
  }
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Tạo tệp SVG chuẩn kích thước vật lí (pt / mm) nhúng ảnh PNG độ phân giải cao lossless
 * giúp giữ nguyên 100% phông chữ tiếng Việt, ký hiệu toán học và hộp màu ndhtex khi mở bằng
 * PowerPoint, Word, Inkscape hoặc trình duyệt.
 */
function buildStandaloneSvgFromCanvas(
  canvas: HTMLCanvasElement,
  dpi: number,
  title: string
): Uint8Array {
  const widthPt = Number(((canvas.width * 72) / dpi).toFixed(2));
  const heightPt = Number(((canvas.height * 72) / dpi).toFixed(2));
  const pngDataUrl = canvas.toDataURL('image/png');
  const escapedTitle = title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const svg = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${widthPt}pt" height="${heightPt}pt" viewBox="0 0 ${widthPt} ${heightPt}">`,
    `  <title>${escapedTitle}</title>`,
    `  <image x="0" y="0" width="${widthPt}" height="${heightPt}" preserveAspectRatio="none" href="${pngDataUrl}" />`,
    `</svg>`,
    '',
  ].join('\n');

  return new TextEncoder().encode(svg);
}

export async function renderPreviewDataUrl(
  pdfBytes: Uint8Array,
  pageNumber: number,
  options: {maxWidthPx?: number; autoCrop: boolean; transparentBackground: boolean}
): Promise<{dataUrl: string; widthPx: number; heightPx: number}> {
  const copy = new Uint8Array(pdfBytes.byteLength);
  copy.set(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({data: copy});
  const doc = await loadingTask.promise;
  try {
    const safePage = Math.max(1, Math.min(doc.numPages, pageNumber));
    const page = await doc.getPage(safePage);
    const vp1 = page.getViewport({scale: 1});
    const scale = Math.min(2.2, (options.maxWidthPx ?? 520) / Math.max(1, vp1.width));
    let canvas = await renderPdfPageToCanvas(doc, safePage, scale, options.transparentBackground);
    if (options.autoCrop) {
      canvas = autoCropCanvas(canvas, 10, options.transparentBackground);
    }
    return {
      dataUrl: canvas.toDataURL('image/png'),
      widthPx: canvas.width,
      heightPx: canvas.height,
    };
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

export async function exportDocumentArtifacts(
  options: ExportOptions
): Promise<ExportArtifact[]> {
  const baseName = slugifyExportName(options.baseFileName);

  if (options.format === 'pdf') {
    return [
      {
        fileName: `${baseName}.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(options.pdfBytes),
      },
    ];
  }

  const copy = new Uint8Array(options.pdfBytes.byteLength);
  copy.set(options.pdfBytes);
  const loadingTask = pdfjsLib.getDocument({data: copy});
  const doc = await loadingTask.promise;

  try {
    const validPages =
      options.pageNumbers.length > 0
        ? options.pageNumbers.filter((p) => p >= 1 && p <= doc.numPages)
        : [1];
    const scale = options.dpi / 72;
    const transparent = options.format !== 'jpg' && options.transparentBackground;
    const padPx = Math.max(8, Math.round((options.dpi / 72) * 6));

    const renderedPages: Array<{pageNumber: number; canvas: HTMLCanvasElement}> = [];
    for (const p of validPages) {
      let canvas = await renderPdfPageToCanvas(doc, p, scale, transparent);
      if (options.autoCrop) {
        canvas = autoCropCanvas(canvas, padPx, transparent);
      }
      renderedPages.push({pageNumber: p, canvas});
    }

    if (options.stitchVertical && renderedPages.length > 1) {
      const gapPx = Math.round((options.dpi / 72) * 14);
      const stitched = stitchCanvasesVertically(
        renderedPages.map((r) => r.canvas),
        gapPx,
        transparent
      );
      return [await encodeSingleArtifact(stitched, baseName, options)];
    }

    const artifacts: ExportArtifact[] = [];
    for (const item of renderedPages) {
      const suffix = renderedPages.length > 1 ? `-trang-${item.pageNumber}` : '';
      artifacts.push(await encodeSingleArtifact(item.canvas, `${baseName}${suffix}`, options));
    }
    return artifacts;
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

async function encodeSingleArtifact(
  canvas: HTMLCanvasElement,
  stemName: string,
  options: ExportOptions
): Promise<ExportArtifact> {
  if (options.format === 'png') {
    const bytes = await canvasToBytes(canvas, 'image/png');
    return {
      fileName: `${stemName}.png`,
      mimeType: 'image/png',
      bytes,
      widthPx: canvas.width,
      heightPx: canvas.height,
    };
  }
  if (options.format === 'jpg') {
    const bytes = await canvasToBytes(canvas, 'image/jpeg', options.jpgQuality);
    return {
      fileName: `${stemName}.jpg`,
      mimeType: 'image/jpeg',
      bytes,
      widthPx: canvas.width,
      heightPx: canvas.height,
    };
  }
  const bytes = buildStandaloneSvgFromCanvas(canvas, options.dpi, stemName);
  return {
    fileName: `${stemName}.svg`,
    mimeType: 'image/svg+xml',
    bytes,
    widthPx: canvas.width,
    heightPx: canvas.height,
  };
}

export function triggerArtifactDownload(artifact: ExportArtifact): void {
  const bytes = new Uint8Array(artifact.bytes.byteLength);
  bytes.set(artifact.bytes);
  const blob = new Blob([bytes.buffer], {type: artifact.mimeType});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = artifact.fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
