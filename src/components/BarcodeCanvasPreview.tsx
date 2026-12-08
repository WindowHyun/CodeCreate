import React, { useMemo } from 'react';
import { AlertTriangle, Eye } from 'lucide-react';
import { Code128Result } from '../lib/code128';
import {
  BarcodeRenderOptions,
  computeBarcodeDimensions,
  computeContrastRatio,
  extractBarRuns,
} from '../lib/barcodeRenderer';

interface BarcodeCanvasPreviewProps {
  result: Code128Result;
  options: BarcodeRenderOptions;
  showQuietZoneGuides: boolean;
  onToggleQuietZoneGuides: () => void;
}

export const BarcodeCanvasPreview: React.FC<BarcodeCanvasPreviewProps> = ({
  result,
  options,
  showQuietZoneGuides,
  onToggleQuietZoneGuides,
}) => {
  const dims = useMemo(() => computeBarcodeDimensions(result, options), [result, options]);
  const runs = useMemo(
    () => (result.valid ? extractBarRuns(result.binaryModules) : []),
    [result.valid, result.binaryModules]
  );
  const contrastRatio = useMemo(
    () => computeContrastRatio(options.barColor, options.bgColor),
    [options.barColor, options.bgColor]
  );
  const isLowContrast = contrastRatio < 4.5;

  const quietPx = options.quietZoneModules * options.moduleWidth;
  const barcodePx = result.barcodeModules * options.moduleWidth;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-only-container">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 no-print">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
          <span className="font-semibold text-slate-900">미리보기</span>
          {result.valid ? (
            <>
              <span aria-hidden="true">·</span>
              <span>Start {result.startSubset}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{result.symbols.length} 심볼</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{result.barcodeModules} 모듈</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {dims.totalWidth} × {dims.totalHeight} px
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">Chk {result.checksum}</span>
            </>
          ) : (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-red-600 font-medium">입력 오류</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleQuietZoneGuides}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 ${
            showQuietZoneGuides
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>여백 가이드</span>
        </button>
      </div>

      <div
        className="relative flex flex-col items-center justify-center min-h-[280px] p-8 overflow-x-auto"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(148, 163, 184, 0.28) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      >
        {result.valid ? (
          <div className="relative inline-block shadow-sm border border-slate-200/80 print-only-container">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width={dims.totalWidth}
              height={dims.totalHeight}
              viewBox={`0 0 ${dims.totalWidth} ${dims.totalHeight}`}
              shapeRendering="crispEdges"
              role="img"
              aria-label={`Code 128 바코드: ${result.input}`}
              className="block max-w-full h-auto"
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
                  y={dims.barsStartY + options.barHeight + options.textMargin + options.fontSize * 0.82}
                  textAnchor="middle"
                  fontFamily="'IBM Plex Mono', monospace"
                  fontSize={options.fontSize}
                  fontWeight={500}
                  letterSpacing="1.5"
                  fill={options.barColor}
                >
                  {result.input}
                </text>
              )}

              {showQuietZoneGuides && quietPx > 0 && (
                <g className="no-print" pointerEvents="none">
                  <rect
                    x={0}
                    y={dims.barsStartY}
                    width={quietPx}
                    height={options.barHeight}
                    fill="rgba(37, 99, 235, 0.14)"
                    stroke="#2563EB"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                  <rect
                    x={dims.barsStartX + barcodePx}
                    y={dims.barsStartY}
                    width={quietPx}
                    height={options.barHeight}
                    fill="rgba(37, 99, 235, 0.14)"
                    stroke="#2563EB"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                </g>
              )}
            </svg>
          </div>
        ) : (
          <div className="max-w-md text-center p-6 bg-white border border-red-200 rounded-lg">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-red-50 text-red-600 mb-3">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-slate-900 mb-1">바코드를 생성할 수 없습니다</p>
            <p className="text-xs text-red-700 leading-relaxed">{result.error}</p>
          </div>
        )}
      </div>

      {result.valid && isLowContrast && (
        <div className="flex items-center gap-2.5 px-5 py-3 bg-amber-50 border-t border-amber-200 text-xs text-amber-900 no-print">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
          <span>
            바코드와 배경의 명암비가 낮습니다 (<span className="font-mono tabular-nums">{contrastRatio.toFixed(1)}:1</span>).
            스캐너 인식률을 높이려면 최소 4.5:1 이상의 어두운 막대와 밝은 배경 조합을 권장합니다.
          </span>
        </div>
      )}
    </div>
  );
};
