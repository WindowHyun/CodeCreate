import React from 'react';
import { Code128Result } from '../lib/code128';

interface EncodingInspectorProps {
  result: Code128Result;
}

const KIND_LABELS: Record<string, string> = {
  START: '시작',
  DATA: '데이터',
  SHIFT: '시프트',
  SWITCH: '전환',
  CHECK: '체크섬',
  STOP: '종료',
};

export const EncodingInspector: React.FC<EncodingInspectorProps> = ({ result }) => {
  if (!result.valid) {
    return null;
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">인코딩 구조 분석</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Modulo 103 체크섬과 심볼별 막대/공백 모듈 폭 (총 {result.barcodeModules} 모듈)
          </p>
        </div>
        <div className="text-xs text-slate-600 font-mono tabular-nums">
          체크섬 값: {result.checksum} (mod 103)
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/40 text-xs font-medium text-slate-500">
              <th className="py-2.5 px-4 tabular-nums">#</th>
              <th className="py-2.5 px-4">구분</th>
              <th className="py-2.5 px-4">세트</th>
              <th className="py-2.5 px-4">문자/심볼</th>
              <th className="py-2.5 px-4 text-right tabular-nums">코드 값</th>
              <th className="py-2.5 px-4 font-mono">모듈 패턴 (B/S)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {result.symbols.map((sym) => (
              <tr key={sym.index} className="hover:bg-slate-50 transition-colors h-9">
                <td className="py-2 px-4 font-mono tabular-nums text-slate-500">{sym.index}</td>
                <td className="py-2 px-4 font-medium text-slate-800">
                  {KIND_LABELS[sym.kind] ?? sym.kind}
                </td>
                <td className="py-2 px-4 font-mono text-slate-600">
                  {sym.subset === 'SYS' ? '—' : `128${sym.subset}`}
                </td>
                <td className="py-2 px-4 font-mono font-medium text-slate-900">{sym.label}</td>
                <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-700">
                  {sym.value}
                </td>
                <td className="py-2 px-4 font-mono tabular-nums tracking-wider text-slate-700">
                  {sym.pattern}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
