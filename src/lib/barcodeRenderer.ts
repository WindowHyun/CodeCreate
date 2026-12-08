import { Code128Result } from './code128';

export interface BarcodeRenderOptions {
  moduleWidth: number;
  barHeight: number;
  quietZoneModules: number;
  verticalPadding: number;
  showText: boolean;
  fontSize: number;
  textMargin: number;
  topLabel: string;
  barColor: string;
  bgColor: string;
}

export interface BarRun {
  xModule: number;
  widthModules: number;
}

export function extractBarRuns(binaryModules: string): BarRun[] {
  const runs: BarRun[] = [];
  let i = 0;
  while (i < binaryModules.length) {
    if (binaryModules[i] === '1') {
      const start = i;
      while (i < binaryModules.length && binaryModules[i] === '1') {
        i++;
      }
      runs.push({ xModule: start, widthModules: i - start });
    } else {
      i++;
    }
  }
  return runs;
}

export function computeBarcodeDimensions(
  result: Code128Result,
  opts: BarcodeRenderOptions
): {
  totalWidth: number;
  totalHeight: number;
  barsStartX: number;
  barsStartY: number;
  topLabelHeight: number;
  bottomTextHeight: number;
} {
  const quietPx = opts.quietZoneModules * opts.moduleWidth;
  const barcodePx = result.barcodeModules * opts.moduleWidth;
  const totalWidth = Math.max(1, Math.round(quietPx * 2 + barcodePx));

  const hasTopLabel = opts.topLabel.trim().length > 0;
  const topLabelHeight = hasTopLabel ? Math.round(opts.fontSize * 1.1 + 8) : 0;
  const bottomTextHeight = opts.showText ? Math.round(opts.fontSize + opts.textMargin) : 0;

  const barsStartX = quietPx;
  const barsStartY = opts.verticalPadding + topLabelHeight;
  const totalHeight = Math.max(
    1,
    Math.round(opts.verticalPadding * 2 + topLabelHeight + opts.barHeight + bottomTextHeight)
  );

  return {
    totalWidth,
    totalHeight,
    barsStartX,
    barsStartY,
    topLabelHeight,
    bottomTextHeight,
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildBarcodeSvgString(
  result: Code128Result,
  opts: BarcodeRenderOptions
): string {
  if (!result.valid) return '';

  const dims = computeBarcodeDimensions(result, opts);
  const runs = extractBarRuns(result.binaryModules);

  const rects = runs
    .map((run) => {
      const x = dims.barsStartX + run.xModule * opts.moduleWidth;
      const w = run.widthModules * opts.moduleWidth;
      return `  <rect x="${x}" y="${dims.barsStartY}" width="${w}" height="${opts.barHeight}" fill="${escapeXml(opts.barColor)}" />`;
    })
    .join('\n');

  const topLabelText = opts.topLabel.trim()
    ? `  <text x="${dims.totalWidth / 2}" y="${opts.verticalPadding + opts.fontSize * 0.85}" text-anchor="middle" font-family="'Plus Jakarta Sans', 'Noto Sans KR', sans-serif" font-size="${Math.max(11, Math.round(opts.fontSize * 0.85))}" font-weight="600" fill="${escapeXml(opts.barColor)}">${escapeXml(opts.topLabel.trim())}</text>\n`
    : '';

  const bottomTextY = dims.barsStartY + opts.barHeight + opts.textMargin + opts.fontSize * 0.82;
  const bottomText = opts.showText
    ? `  <text x="${dims.totalWidth / 2}" y="${bottomTextY}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${opts.fontSize}" font-weight="500" letter-spacing="1.5" fill="${escapeXml(opts.barColor)}">${escapeXml(result.input)}</text>\n`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${dims.totalWidth}" height="${dims.totalHeight}" viewBox="0 0 ${dims.totalWidth} ${dims.totalHeight}" shape-rendering="crispEdges">
  <rect x="0" y="0" width="${dims.totalWidth}" height="${dims.totalHeight}" fill="${escapeXml(opts.bgColor)}" />
${topLabelText}${rects}
${bottomText}</svg>`;
}

export function renderBarcodeToCanvas(
  result: Code128Result,
  opts: BarcodeRenderOptions,
  scale = 2
): HTMLCanvasElement {
  const dims = computeBarcodeDimensions(result, opts);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(dims.totalWidth * scale);
  canvas.height = Math.round(dims.totalHeight * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);
  ctx.fillStyle = opts.bgColor;
  ctx.fillRect(0, 0, dims.totalWidth, dims.totalHeight);

  const runs = extractBarRuns(result.binaryModules);
  ctx.fillStyle = opts.barColor;
  for (const run of runs) {
    const x = dims.barsStartX + run.xModule * opts.moduleWidth;
    const w = run.widthModules * opts.moduleWidth;
    ctx.fillRect(x, dims.barsStartY, w, opts.barHeight);
  }

  if (opts.topLabel.trim()) {
    const topSize = Math.max(11, Math.round(opts.fontSize * 0.85));
    ctx.fillStyle = opts.barColor;
    ctx.font = `600 ${topSize}px "Plus Jakarta Sans", "Noto Sans KR", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(opts.topLabel.trim(), dims.totalWidth / 2, opts.verticalPadding + opts.fontSize * 0.85);
  }

  if (opts.showText) {
    ctx.fillStyle = opts.barColor;
    ctx.font = `500 ${opts.fontSize}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const bottomTextY = dims.barsStartY + opts.barHeight + opts.textMargin + opts.fontSize * 0.82;
    ctx.fillText(result.input, dims.totalWidth / 2, bottomTextY);
  }

  return canvas;
}

export async function exportCanvasToPngBlob(
  result: Code128Result,
  opts: BarcodeRenderOptions,
  scale = 2
): Promise<Blob | null> {
  const canvas = renderBarcodeToCanvas(result, opts, scale);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function sanitizeFilename(input: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 48);
  return cleaned || 'code128';
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) return null;
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function relativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function computeContrastRatio(hex1: string, hex2: string): number {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  if (!rgb1 || !rgb2) return 21;
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}
