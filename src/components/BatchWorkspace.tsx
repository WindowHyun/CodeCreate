import React, { useMemo, useState } from 'react';
import { Download, Plus, Printer, Trash2 } from 'lucide-react';
import { Code128Subset, encodeCode128 } from '../lib/code128';
import {
  BarcodeRenderOptions,
  buildBarcodeSvgString,
  computeBarcodeDimensions,
  exportCanvasToPngBlob,
  extractBarRuns,
  sanitizeFilename,
  triggerFileDownload,
} from '../lib/barcodeRenderer';

interface BatchWorkspaceProps {
  subset: Code128Subset;
  options: BarcodeRenderOptions;
  onSubsetChange: (subset: Code128Subset) => void;
}

const DEFAULT_BATCH_TEXT = [
  'SKU-2026-001',
  'SKU-2026-002',
  'SKU-2026-003',
  'SKU-2026-004',
  '88012345678901',
  'LOGI-KR-90412',
].join('\n');

export const BatchWorkspace: React.FC<BatchWorkspaceProps> = ({
  subset,
  options,
  onSubsetChange,
}) => {
  const [rawLines, setRawLines] = useState<string>(DEFAULT_BATCH_TEXT);
  const [seqPrefix, setSeqPrefix] = useState<string>('BOX-');
  const [seqStart, setSeqStart] = useState<number>(1);
  const [seqCount, setSeqCount] = useState<number>(8);
  const [seqPad, setSeqPad] = useState<number>(4);

  const items = useMemo(() => {
    return rawLines
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .slice(0, 100)
      .map((value, idx) => ({
        id: `${idx}-${value}`,
        value,
        encoded: encodeCode128(value, subset),
      }));
  }, [rawLines, subset]);

  const validCount = useMemo(() => items.filter((item) => item.encoded.valid).length, [items]);

  const handleGenerateSequence = () => {
    const safeCount = Math.min(Math.max(1, seqCount), 100);
    const safeStart = Math.max(0, seqStart);
    const safePad = Math.min(Math.max(1, seqPad), 12);
    const generated: string[] = [];
    for (let i = 0; i < safeCount; i++) {
      const numStr = String(safeStart + i).padStart(safePad, '0');
      generated.push(`${seqPrefix}${numStr}`);
    }
    setRawLines(generated.join('\n'));
  };

  const handleDownloadSvg = (value: string) => {
    const res = encodeCode128(value, subset);
    if (!res.valid) return;
    const svg = buildBarcodeSvgString(res, options);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerFileDownload(blob, `${sanitizeFilename(value)}.svg`);
  };

  const handleDownloadPng = async (value: string) => {
    const res = encodeCode128(value, subset);
    if (!res.valid) return;
    const blob = await exportCanvasToPngBlob(res, options, 2);
    if (blob) {
      triggerFileDownload(blob, `${sanitizeFilename(value)}.png`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5 no-print">
        <div>
          <h2 className="text-base font-semibold text-slate-900">일괄 입력 목록</h2>
          <p className="text-xs text-slate-500 mt-1">
            한 줄에 하나의 값을 입력하세요 (최대 100개).
          </p>
        </div>

        <div>
          <label htmlFor="batch-subset" className="block text-xs font-medium text-slate-700 mb-1.5">
            인코딩 서브셋
          </label>
          <div id="batch-subset" className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['AUTO', 'A', 'B', 'C'] as Code128Subset[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onSubsetChange(mode)}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  subset === mode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'AUTO' ? '자동' : `128${mode}`}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="batch-textarea" className="text-xs font-medium text-slate-700">
              데이터 목록
            </label>
            <button
              type="button"
              onClick={() => setRawLines('')}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>비우기</span>
            </button>
          </div>
          <textarea
            id="batch-textarea"
            value={rawLines}
            onChange={(e) => setRawLines(e.target.value)}
            rows={8}
            placeholder={'SKU-0001\nSKU-0002\nSKU-0003'}
            className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent resize-y"
          />
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            총 {items.length}개 항목 · 생성 가능 {validCount}개
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="text-xs font-semibold text-slate-900">연속 시리얼 자동 채우기</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="seq-prefix" className="block text-xs text-slate-600 mb-1">
                접두사
              </label>
              <input
                id="seq-prefix"
                type="text"
                value={seqPrefix}
                onChange={(e) => setSeqPrefix(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="seq-start" className="block text-xs text-slate-600 mb-1">
                시작 번호
              </label>
              <input
                id="seq-start"
                type="number"
                min={0}
                value={seqStart}
                onChange={(e) => setSeqStart(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="seq-pad" className="block text-xs text-slate-600 mb-1">
                자릿수 (0 채움)
              </label>
              <input
                id="seq-pad"
                type="number"
                min={1}
                max={12}
                value={seqPad}
                onChange={(e) => setSeqPad(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="seq-count" className="block text-xs text-slate-600 mb-1">
                생성 개수
              </label>
              <input
                id="seq-count"
                type="number"
                min={1}
                max={100}
                value={seqCount}
                onChange={(e) => setSeqCount(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateSequence}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>연속 번호로 채우기</span>
          </button>
        </div>
      </section>

      <section className="lg:col-span-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-5 py-3.5 no-print">
          <div className="text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-slate-900">라벨 시트 미리보기</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{validCount}개 라벨 준비됨</span>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={validCount === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>전체 라벨 인쇄</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center no-print">
            <p className="text-sm font-semibold text-slate-900">생성할 바코드 데이터가 없습니다</p>
            <p className="text-xs text-slate-500 mt-1">
              왼쪽 입력창에 바코드 값을 입력하거나 연속 번호 채우기를 눌러주세요.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:grid-cols-2 print:gap-3">
            {items.map((item) => {
              const res = item.encoded;
              const dims = computeBarcodeDimensions(res, options);
              const runs = res.valid ? extractBarRuns(res.binaryModules) : [];

              return (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 print:border-slate-300 print:rounded-none print:break-inside-avoid"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 no-print">
                    <span className="font-mono font-medium text-slate-900 truncate max-w-[180px]">
                      {item.value}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {res.valid ? `128${res.startSubset} · Chk ${res.checksum}` : '오류'}
                    </span>
                  </div>

                  <div className="flex items-center justify-center py-2 overflow-x-auto">
                    {res.valid ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width={dims.totalWidth}
                        height={dims.totalHeight}
                        viewBox={`0 0 ${dims.totalWidth} ${dims.totalHeight}`}
                        shapeRendering="crispEdges"
                        className="max-w-full h-auto"
                        role="img"
                        aria-label={`Code 128 바코드: ${res.input}`}
                      >
                        <rect
                          x={0}
                          y={0}
                          width={dims.totalWidth}
                          height={dims.totalHeight}
                          fill={options.bgColor}
                        />
                        {options.topLabel.trim() && (
                          <text
                            x={dims.totalWidth / 2}
                            y={options.verticalPadding + options.fontSize * 0.85}
                            textAnchor="middle"
                            fontFamily="'Plus Jakarta Sans', 'Noto Sans KR', sans-serif"
                            fontSize={Math.max(11, Math.round(options.fontSize * 0.85))}
                            fontWeight={600}
                            fill={options.barColor}
                          >
                            {options.topLabel.trim()}
                          </text>
                        )}
                        {runs.map((run) => (
                          <rect
                            key={run.xModule}
                            x={dims.barsStartX + run.xModule * options.moduleWidth}
                            y={dims.barsStartY}
                            width={run.widthModules * options.moduleWidth}
                            height={options.barHeight}
                            fill={options.barColor}
                          />
                        ))}
                        {options.showText && (
                          <text
                            x={dims.totalWidth / 2}
                            y={
                              dims.barsStartY +
                              options.barHeight +
                              options.textMargin +
                              options.fontSize * 0.82
                            }
                            textAnchor="middle"
                            fontFamily="'IBM Plex Mono', monospace"
                            fontSize={options.fontSize}
                            fontWeight={500}
                            letterSpacing="1.5"
                            fill={options.barColor}
                          >
                            {res.input}
                          </text>
                        )}
                      </svg>
                    ) : (
                      <p className="text-xs text-red-600 text-center py-4">{res.error}</p>
                    )}
                  </div>

                  {res.valid && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 no-print">
                      <button
                        type="button"
                        onClick={() => handleDownloadSvg(item.value)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                      >
                        <Download className="w-3 h-3" aria-hidden="true" />
                        <span>SVG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadPng(item.value)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                      >
                        <Download className="w-3 h-3" aria-hidden="true" />
                        <span>PNG</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
