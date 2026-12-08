import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  History,
  Printer,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { Code128Subset, encodeCode128 } from './lib/code128';
import {
  BarcodeRenderOptions,
  buildBarcodeSvgString,
  exportCanvasToPngBlob,
  sanitizeFilename,
  triggerFileDownload,
} from './lib/barcodeRenderer';
import { BarcodeCanvasPreview } from './components/BarcodeCanvasPreview';
import { EncodingInspector } from './components/EncodingInspector';
import { BatchWorkspace } from './components/BatchWorkspace';
import { SpecGuideSection } from './components/SpecGuideSection';

type WorkspaceTab = 'single' | 'batch' | 'guide';

interface HistoryEntry {
  id: string;
  value: string;
  subset: Code128Subset;
  savedAt: string;
}

const HISTORY_STORAGE_KEY = 'code128_studio_history_v1';

const DEFAULT_OPTIONS: BarcodeRenderOptions = {
  moduleWidth: 2,
  barHeight: 96,
  quietZoneModules: 10,
  verticalPadding: 16,
  showText: true,
  fontSize: 15,
  textMargin: 8,
  topLabel: '',
  barColor: '#0F172A',
  bgColor: '#FFFFFF',
};

const PRESET_SAMPLES: { label: string; value: string; subset: Code128Subset }[] = [
  { label: '혼합 품번', value: 'ITEM-20260418', subset: 'AUTO' },
  { label: '운송장 숫자', value: '60912345678902', subset: 'C' },
  { label: '영문 소문자', value: 'Asset-kr09-b', subset: 'B' },
  { label: '대문자 코드', value: 'WAREHOUSE-A12', subset: 'A' },
];

const COLOR_PRESETS: { label: string; barColor: string; bgColor: string }[] = [
  { label: '클래식 흑백', barColor: '#0F172A', bgColor: '#FFFFFF' },
  { label: '딥 네이비', barColor: '#1E3A8A', bgColor: '#FFFFFF' },
  { label: '반전 다크', barColor: '#F8FAFC', bgColor: '#0F172A' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('single');
  const [inputValue, setInputValue] = useState<string>('CODE128-20260418');
  const [subset, setSubset] = useState<Code128Subset>('AUTO');
  const [options, setOptions] = useState<BarcodeRenderOptions>(DEFAULT_OPTIONS);
  const [showQuietZoneGuides, setShowQuietZoneGuides] = useState<boolean>(false);
  const [copiedState, setCopiedState] = useState<'none' | 'png' | 'svg'>('none');
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const encoded = useMemo(() => encodeCode128(inputValue, subset), [inputValue, subset]);

  const recordHistory = (val: string, sub: Code128Subset) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    setHistory((prev) => {
      const filtered = prev.filter((h) => !(h.value === trimmed && h.subset === sub));
      const next: HistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        value: trimmed,
        subset: sub,
        savedAt: new Date().toLocaleTimeString('ko-KR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      return [next, ...filtered].slice(0, 12);
    });
  };

  const handleDownloadSvg = () => {
    if (!encoded.valid) return;
    const svg = buildBarcodeSvgString(encoded, options);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerFileDownload(blob, `${sanitizeFilename(encoded.input)}.svg`);
    recordHistory(encoded.input, subset);
  };

  const handleDownloadPng = async (scale = 2) => {
    if (!encoded.valid) return;
    const blob = await exportCanvasToPngBlob(encoded, options, scale);
    if (blob) {
      triggerFileDownload(blob, `${sanitizeFilename(encoded.input)}.png`);
      recordHistory(encoded.input, subset);
    }
  };

  const handleCopySvg = async () => {
    if (!encoded.valid) return;
    const svg = buildBarcodeSvgString(encoded, options);
    try {
      await navigator.clipboard.writeText(svg);
      setCopiedState('svg');
      recordHistory(encoded.input, subset);
      setTimeout(() => setCopiedState('none'), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleCopyPng = async () => {
    if (!encoded.valid) return;
    const blob = await exportCanvasToPngBlob(encoded, options, 2);
    if (!blob) return;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedState('png');
        recordHistory(encoded.input, subset);
        setTimeout(() => setCopiedState('none'), 1800);
      }
    } catch {
      // Clipboard binary write may not be supported in some contexts
    }
  };

  const handlePrint = () => {
    if (activeTab === 'single' && encoded.valid) {
      recordHistory(encoded.input, subset);
    }
    window.print();
  };

  const updateOption = <K extends keyof BarcodeRenderOptions>(
    key: K,
    value: BarcodeRenderOptions[K]
  ) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetOptions = () => {
    setOptions(DEFAULT_OPTIONS);
    setSubset('AUTO');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('single');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Code128 Studio
          </a>

          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600" aria-label="작업 모드">
            <button
              type="button"
              onClick={() => setActiveTab('single')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'single'
                  ? 'text-slate-900 border-blue-600'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              단일 생성
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('batch')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'batch'
                  ? 'text-slate-900 border-blue-600'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              일괄 생성
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('guide')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeTab === 'guide'
                  ? 'text-slate-900 border-blue-600'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              규격 안내
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'batch') {
                  handlePrint();
                } else {
                  handleDownloadPng(2);
                }
              }}
              disabled={activeTab === 'single' && !encoded.valid}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              {activeTab === 'batch' ? (
                <>
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>라벨 인쇄</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>PNG 다운로드</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'single' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Controls Column */}
            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5 no-print">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-base font-semibold text-slate-900">바코드 설정</h1>
                <button
                  type="button"
                  onClick={handleResetOptions}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>초기화</span>
                </button>
              </div>

              {/* Input Data */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="barcode-input" className="text-xs font-medium text-slate-700">
                    바코드 데이터 (ASCII)
                  </label>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {inputValue.length}자
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="barcode-input"
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="예: SKU-2026-001"
                    className="w-full pl-3 pr-9 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
                  />
                  {inputValue.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setInputValue('')}
                      aria-label="입력 지우기"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 mt-2">
                  {PRESET_SAMPLES.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => {
                        setInputValue(sample.value);
                        setSubset(sample.subset);
                      }}
                      className="px-2.5 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subset Selector */}
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  코드 세트 (Code 128 서브셋)
                </span>
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['AUTO', 'A', 'B', 'C'] as Code128Subset[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSubset(mode)}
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

              {/* Dimensions */}
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label htmlFor="range-module-width" className="font-medium text-slate-700">
                      막대 모듈 너비 (X-Dimension)
                    </label>
                    <span className="font-mono tabular-nums text-slate-900">
                      {options.moduleWidth} px
                    </span>
                  </div>
                  <input
                    id="range-module-width"
                    type="range"
                    min={1}
                    max={5}
                    step={0.5}
                    value={options.moduleWidth}
                    onChange={(e) => updateOption('moduleWidth', Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label htmlFor="range-bar-height" className="font-medium text-slate-700">
                      바코드 높이
                    </label>
                    <span className="font-mono tabular-nums text-slate-900">
                      {options.barHeight} px
                    </span>
                  </div>
                  <input
                    id="range-bar-height"
                    type="range"
                    min={40}
                    max={200}
                    step={4}
                    value={options.barHeight}
                    onChange={(e) => updateOption('barHeight', Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label htmlFor="range-quiet-zone" className="font-medium text-slate-700">
                      좌우 여백 (Quiet Zone)
                    </label>
                    <span className="font-mono tabular-nums text-slate-900">
                      {options.quietZoneModules} 모듈
                    </span>
                  </div>
                  <input
                    id="range-quiet-zone"
                    type="range"
                    min={0}
                    max={25}
                    step={1}
                    value={options.quietZoneModules}
                    onChange={(e) => updateOption('quietZoneModules', Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>
              </div>

              {/* Typography & Labels */}
              <div className="pt-4 border-t border-slate-200 space-y-3.5">
                <div>
                  <label htmlFor="top-label-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    상단 라벨 (선택)
                  </label>
                  <input
                    id="top-label-input"
                    type="text"
                    value={options.topLabel}
                    onChange={(e) => updateOption('topLabel', e.target.value)}
                    placeholder="예: 서울 물류센터 A-03"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <label htmlFor="toggle-show-text" className="text-xs font-medium text-slate-700">
                    하단 판독 텍스트 표시
                  </label>
                  <input
                    id="toggle-show-text"
                    type="checkbox"
                    checked={options.showText}
                    onChange={(e) => updateOption('showText', e.target.checked)}
                    className="w-4 h-4 accent-blue-600 rounded"
                  />
                </div>

                {options.showText && (
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label htmlFor="range-font-size" className="font-medium text-slate-700">
                        텍스트 크기
                      </label>
                      <span className="font-mono tabular-nums text-slate-900">
                        {options.fontSize} px
                      </span>
                    </div>
                    <input
                      id="range-font-size"
                      type="range"
                      min={11}
                      max={24}
                      step={1}
                      value={options.fontSize}
                      onChange={(e) => updateOption('fontSize', Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                )}
              </div>

              {/* Colors */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">색상 설정</span>
                  <div className="flex items-center gap-1.5">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          updateOption('barColor', preset.barColor);
                          updateOption('bgColor', preset.bgColor);
                        }}
                        className="px-2 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex items-center justify-between px-3 py-2 border border-slate-200 rounded-lg text-xs">
                    <span className="text-slate-700">막대</span>
                    <input
                      type="color"
                      value={options.barColor}
                      onChange={(e) => updateOption('barColor', e.target.value)}
                      className="w-6 h-6 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between px-3 py-2 border border-slate-200 rounded-lg text-xs">
                    <span className="text-slate-700">배경</span>
                    <input
                      type="color"
                      value={options.bgColor}
                      onChange={(e) => updateOption('bgColor', e.target.value)}
                      className="w-6 h-6 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </aside>

            {/* Preview & Output Column */}
            <div className="lg:col-span-8 space-y-6">
              <BarcodeCanvasPreview
                result={encoded}
                options={options}
                showQuietZoneGuides={showQuietZoneGuides}
                onToggleQuietZoneGuides={() => setShowQuietZoneGuides((v) => !v)}
              />

              {/* Export Action Bar */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    disabled={!encoded.valid}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>SVG 다운로드</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPng(2)}
                    disabled={!encoded.valid}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>PNG (2× 고해상도)</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyPng}
                    disabled={!encoded.valid}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedState === 'png' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedState === 'png' ? '이미지 복사됨' : '이미지 복사'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySvg}
                    disabled={!encoded.valid}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedState === 'svg' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedState === 'svg' ? 'SVG 복사됨' : 'SVG 코드 복사'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrint}
                    disabled={!encoded.valid}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>인쇄</span>
                  </button>
                </div>
              </div>

              {/* Encoding Inspector */}
              <EncodingInspector result={encoded} />

              {/* Local History */}
              {history.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
                  <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <History className="w-4 h-4 text-slate-500" aria-hidden="true" />
                      <span>최근 내보낸 기록</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHistory([])}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>전체 삭제</span>
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {history.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-slate-50 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setInputValue(item.value);
                            setSubset(item.subset);
                          }}
                          className="flex-1 text-left flex items-center gap-3 min-w-0"
                        >
                          <span className="font-mono text-xs font-medium text-slate-900 truncate">
                            {item.value}
                          </span>
                          <span className="text-xs text-slate-500 shrink-0">
                            {item.subset === 'AUTO' ? '자동' : `128${item.subset}`}
                          </span>
                        </button>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-mono tabular-nums text-slate-400">
                            {item.savedAt}
                          </span>
                          <button
                            type="button"
                            aria-label="기록 삭제"
                            onClick={() =>
                              setHistory((prev) => prev.filter((entry) => entry.id !== item.id))
                            }
                            className="p-1 text-slate-400 hover:text-red-600 rounded"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'batch' && (
          <BatchWorkspace
            subset={subset}
            options={options}
            onSubsetChange={setSubset}
          />
        )}

        {activeTab === 'guide' && <SpecGuideSection />}
      </main>
    </div>
  );
}
