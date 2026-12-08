import React from 'react';

export const SpecGuideSection: React.FC = () => {
  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">ISO/IEC 15417 Code 128 표준 개요</h2>
        <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
          Code 128은 물류, 재고 관리, 유통, 의료 및 제조 현장에서 가장 널리 쓰이는 고밀도 선형 바코드 규격입니다.
          ASCII 전체 문자(0~127)를 표현할 수 있으며, 데이터 내용에 따라 3가지 코드 세트를 동적으로 전환하여 바코드 길이를 최소화합니다.
        </p>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <h3 className="text-sm font-semibold text-slate-900">코드 세트별 지원 범위</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/40 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">서브셋</th>
                <th className="py-3 px-6">시작 코드</th>
                <th className="py-3 px-6">지원 문자 범위</th>
                <th className="py-3 px-6">주요 활용 사례</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
              <tr>
                <td className="py-3.5 px-6 font-mono font-semibold text-slate-900">Code 128A</td>
                <td className="py-3.5 px-6 font-mono tabular-nums">103</td>
                <td className="py-3.5 px-6">대문자(A-Z), 숫자(0-9), 특수기호, ASCII 제어문자(0~31)</td>
                <td className="py-3.5 px-6 text-slate-600">제어 코드 포함 산업용 라벨, 시리얼 통신 식별자</td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-mono font-semibold text-slate-900">Code 128B</td>
                <td className="py-3.5 px-6 font-mono tabular-nums">104</td>
                <td className="py-3.5 px-6">대문자·소문자(A-Z, a-z), 숫자(0-9), 출력 가능 특수기호(ASCII 32~127)</td>
                <td className="py-3.5 px-6 text-slate-600">SKU 품번, 영문·숫자 혼합 자산 관리 번호</td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-mono font-semibold text-slate-900">Code 128C</td>
                <td className="py-3.5 px-6 font-mono tabular-nums">105</td>
                <td className="py-3.5 px-6">짝수 자릿수 숫자 전용 (00~99, 2자리씩 1심볼로 압축)</td>
                <td className="py-3.5 px-6 text-slate-600">택배 운송장 번호, 물류 박스 번호, 고밀도 숫자 코드</td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-semibold text-blue-700">자동 최적화 (Auto)</td>
                <td className="py-3.5 px-6 font-mono tabular-nums">동적 선택</td>
                <td className="py-3.5 px-6">동적 계획법(DP)으로 A/B/C 전환 및 Shift 비용을 최소화</td>
                <td className="py-3.5 px-6 text-slate-600">영문과 긴 숫자열이 섞인 모든 바코드에 권장</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900">여백 (Quiet Zone) 권장 기준</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            바코드 좌우에는 스캐너가 시작과 끝을 인식할 수 있도록 최소한 가장 얇은 막대 폭(1모듈)의{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">10배</span> 이상 빈 여백이 필요합니다.
            기본 설정값인 <span className="font-mono tabular-nums">10 모듈</span>을 유지하면 대부분의 레이저 및 카메라 스캐너에서 안정적으로 읽힙니다.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900">Modulo 103 체크섬 검증</h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Code 128은 데이터 무결성을 위해 시작 심볼 값과 각 위치별 가중치 합을{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">103</span>으로 나눈 나머지를 체크섬 심볼로 자동 추가합니다.
            인코딩 구조 분석 표에서 각 심볼의 가중치와 패턴을 직접 확인할 수 있습니다.
          </p>
        </div>
      </section>
    </div>
  );
};
