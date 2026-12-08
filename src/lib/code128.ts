export type Code128Subset = 'AUTO' | 'A' | 'B' | 'C';

export type Code128SymbolKind = 'START' | 'DATA' | 'SHIFT' | 'SWITCH' | 'CHECK' | 'STOP';

export interface EncodedSymbol {
  index: number;
  value: number;
  pattern: string;
  kind: Code128SymbolKind;
  subset: 'A' | 'B' | 'C' | 'SYS';
  label: string;
  rawText: string;
}

export interface Code128Result {
  valid: boolean;
  error?: string;
  input: string;
  requestedSubset: Code128Subset;
  startSubset: 'A' | 'B' | 'C' | null;
  symbols: EncodedSymbol[];
  checksum: number;
  /** Width in modules excluding quiet zones */
  barcodeModules: number;
  /** Full binary module string (1 = bar, 0 = space), excluding quiet zones */
  binaryModules: string;
}

// ISO/IEC 15417 Code 128 bar/space width patterns (values 0..106)
export const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', // 0..9
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', // 10..19
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', // 20..29
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', // 30..39
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', // 40..49
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', // 50..59
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', // 60..69
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', // 70..79
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', // 80..89
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', // 90..99
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112', // 100..106
];

const START_VALUE: Record<'A' | 'B' | 'C', number> = {
  A: 103,
  B: 104,
  C: 105,
};

const CONTROL_NAMES = [
  'NUL', 'SOH', 'STX', 'ETX', 'EOT', 'ENQ', 'ACK', 'BEL',
  'BS', 'TAB', 'LF', 'VT', 'FF', 'CR', 'SO', 'SI',
  'DLE', 'DC1', 'DC2', 'DC3', 'DC4', 'NAK', 'SYN', 'ETB',
  'CAN', 'EM', 'SUB', 'ESC', 'FS', 'GS', 'RS', 'US',
];

function isAsciiDigit(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 48 && code <= 57;
}

export function canEncodeA(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 0 && code <= 95;
}

export function canEncodeB(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 32 && code <= 127;
}

function charToValueA(ch: string): number {
  const code = ch.charCodeAt(0);
  return code >= 32 ? code - 32 : code + 64;
}

function charToValueB(ch: string): number {
  return ch.charCodeAt(0) - 32;
}

function formatCharLabel(ch: string): string {
  const code = ch.charCodeAt(0);
  if (code < 32) return CONTROL_NAMES[code];
  if (code === 32) return 'SPACE';
  if (code === 127) return 'DEL';
  return ch;
}

function patternToBinary(pattern: string): string {
  let out = '';
  for (let i = 0; i < pattern.length; i++) {
    const count = Number(pattern[i]);
    const bit = i % 2 === 0 ? '1' : '0';
    out += bit.repeat(count);
  }
  return out;
}

type SubsetMode = 'A' | 'B' | 'C';

interface StepDraft {
  value: number;
  kind: Code128SymbolKind;
  subset: SubsetMode | 'SYS';
  label: string;
  rawText: string;
}

function encodeAutoDP(input: string): { start: SubsetMode; drafts: StepDraft[] } | null {
  const n = input.length;
  // Validate every character can be encoded by either A or B (all ASCII 0..127)
  for (let i = 0; i < n; i++) {
    const code = input.charCodeAt(i);
    if (code > 127) return null;
  }

  const modes: SubsetMode[] = ['A', 'B', 'C'];
  const INF = 1e9;

  // dp[i][m] = min symbols from index i to n when currently in mode m
  const dp: Record<SubsetMode, number>[] = Array.from({ length: n + 1 }, () => ({
    A: INF,
    B: INF,
    C: INF,
  }));

  type Choice =
    | { type: 'END' }
    | { type: 'CHAR_A'; val: number; nextMode: SubsetMode }
    | { type: 'CHAR_B'; val: number; nextMode: SubsetMode }
    | { type: 'PAIR_C'; val: number; nextMode: SubsetMode }
    | { type: 'SHIFT_TO_B'; val: number }
    | { type: 'SHIFT_TO_A'; val: number }
    | { type: 'SWITCH'; target: SubsetMode; switchVal: number };

  const choice: Record<SubsetMode, Choice | null>[] = Array.from({ length: n + 1 }, () => ({
    A: null,
    B: null,
    C: null,
  }));

  dp[n].A = 0;
  dp[n].B = 0;
  dp[n].C = 0;
  choice[n].A = { type: 'END' };
  choice[n].B = { type: 'END' };
  choice[n].C = { type: 'END' };

  for (let i = n - 1; i >= 0; i--) {
    const ch = input[i];

    // Direct transitions first
    if (canEncodeA(ch) && dp[i + 1].A + 1 < dp[i].A) {
      dp[i].A = dp[i + 1].A + 1;
      choice[i].A = { type: 'CHAR_A', val: charToValueA(ch), nextMode: 'A' };
    }
    if (canEncodeB(ch) && dp[i + 1].B + 1 < dp[i].B) {
      dp[i].B = dp[i + 1].B + 1;
      choice[i].B = { type: 'CHAR_B', val: charToValueB(ch), nextMode: 'B' };
    }
    if (i + 2 <= n && isAsciiDigit(ch) && isAsciiDigit(input[i + 1])) {
      const pairVal = Number(input.slice(i, i + 2));
      if (dp[i + 2].C + 1 < dp[i].C) {
        dp[i].C = dp[i + 2].C + 1;
        choice[i].C = { type: 'PAIR_C', val: pairVal, nextMode: 'C' };
      }
    }

    // Shift transitions (1 char from opposite A/B without switching mode)
    if (canEncodeB(ch) && dp[i + 1].A + 2 < dp[i].A) {
      dp[i].A = dp[i + 1].A + 2;
      choice[i].A = { type: 'SHIFT_TO_B', val: charToValueB(ch) };
    }
    if (canEncodeA(ch) && dp[i + 1].B + 2 < dp[i].B) {
      dp[i].B = dp[i + 1].B + 2;
      choice[i].B = { type: 'SHIFT_TO_A', val: charToValueA(ch) };
    }

    // Mode switch transitions at index i (run 2 passes so any switch can settle)
    for (let pass = 0; pass < 2; pass++) {
      for (const from of modes) {
        for (const to of modes) {
          if (from === to) continue;
          const switchVal = to === 'C' ? 99 : to === 'B' ? 100 : 101;
          const cand = dp[i][to] + 1;
          if (cand < dp[i][from]) {
            dp[i][from] = cand;
            choice[i][from] = { type: 'SWITCH', target: to, switchVal };
          }
        }
      }
    }
  }

  // Prefer B on ties, then C, then A
  let bestStart: SubsetMode = 'B';
  let bestCost = dp[0].B;
  if (dp[0].C < bestCost) {
    bestStart = 'C';
    bestCost = dp[0].C;
  }
  if (dp[0].A < bestCost) {
    bestStart = 'A';
    bestCost = dp[0].A;
  }

  if (bestCost >= INF) return null;

  const drafts: StepDraft[] = [
    {
      value: START_VALUE[bestStart],
      kind: 'START',
      subset: bestStart,
      label: `Start ${bestStart}`,
      rawText: '',
    },
  ];

  let idx = 0;
  let mode: SubsetMode = bestStart;
  let guard = 0;
  while (idx < n && guard < n * 4 + 10) {
    guard++;
    const step = choice[idx][mode];
    if (!step || step.type === 'END') break;

    if (step.type === 'CHAR_A') {
      const raw = input[idx];
      drafts.push({
        value: step.val,
        kind: 'DATA',
        subset: 'A',
        label: formatCharLabel(raw),
        rawText: raw,
      });
      idx += 1;
    } else if (step.type === 'CHAR_B') {
      const raw = input[idx];
      drafts.push({
        value: step.val,
        kind: 'DATA',
        subset: 'B',
        label: formatCharLabel(raw),
        rawText: raw,
      });
      idx += 1;
    } else if (step.type === 'PAIR_C') {
      const raw = input.slice(idx, idx + 2);
      drafts.push({
        value: step.val,
        kind: 'DATA',
        subset: 'C',
        label: raw,
        rawText: raw,
      });
      idx += 2;
    } else if (step.type === 'SHIFT_TO_B') {
      const raw = input[idx];
      drafts.push({
        value: 98,
        kind: 'SHIFT',
        subset: 'A',
        label: 'Shift B',
        rawText: '',
      });
      drafts.push({
        value: step.val,
        kind: 'DATA',
        subset: 'B',
        label: formatCharLabel(raw),
        rawText: raw,
      });
      idx += 1;
    } else if (step.type === 'SHIFT_TO_A') {
      const raw = input[idx];
      drafts.push({
        value: 98,
        kind: 'SHIFT',
        subset: 'B',
        label: 'Shift A',
        rawText: '',
      });
      drafts.push({
        value: step.val,
        kind: 'DATA',
        subset: 'A',
        label: formatCharLabel(raw),
        rawText: raw,
      });
      idx += 1;
    } else if (step.type === 'SWITCH') {
      drafts.push({
        value: step.switchVal,
        kind: 'SWITCH',
        subset: mode,
        label: `Code ${step.target}`,
        rawText: '',
      });
      mode = step.target;
    }
  }

  return { start: bestStart, drafts };
}

export function encodeCode128(input: string, subset: Code128Subset = 'AUTO'): Code128Result {
  if (!input || input.length === 0) {
    return {
      valid: false,
      error: '바코드로 변환할 텍스트 또는 숫자를 입력해 주세요.',
      input,
      requestedSubset: subset,
      startSubset: null,
      symbols: [],
      checksum: 0,
      barcodeModules: 0,
      binaryModules: '',
    };
  }

  // Check for non-ASCII characters first
  for (let i = 0; i < input.length; i++) {
    if (input.charCodeAt(i) > 127) {
      const badChar = input[i];
      return {
        valid: false,
        error: `Code 128 표준은 ASCII 문자(0~127)만 지원합니다. 지원되지 않는 문자: "${badChar}"`,
        input,
        requestedSubset: subset,
        startSubset: null,
        symbols: [],
        checksum: 0,
        barcodeModules: 0,
        binaryModules: '',
      };
    }
  }

  let drafts: StepDraft[] = [];
  let startSubset: SubsetMode = 'B';

  if (subset === 'AUTO') {
    const autoRes = encodeAutoDP(input);
    if (!autoRes) {
      return {
        valid: false,
        error: '입력 문자열을 Code 128로 인코딩할 수 없습니다.',
        input,
        requestedSubset: subset,
        startSubset: null,
        symbols: [],
        checksum: 0,
        barcodeModules: 0,
        binaryModules: '',
      };
    }
    startSubset = autoRes.start;
    drafts = autoRes.drafts;
  } else if (subset === 'A') {
    for (let i = 0; i < input.length; i++) {
      if (!canEncodeA(input[i])) {
        return {
          valid: false,
          error: `Code 128A는 소문자 등 ASCII 96~127 문자를 지원하지 않습니다 ("${input[i]}"). 자동 최적화 또는 Code 128B를 선택해 주세요.`,
          input,
          requestedSubset: subset,
          startSubset: null,
          symbols: [],
          checksum: 0,
          barcodeModules: 0,
          binaryModules: '',
        };
      }
    }
    startSubset = 'A';
    drafts.push({
      value: START_VALUE.A,
      kind: 'START',
      subset: 'A',
      label: 'Start A',
      rawText: '',
    });
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      drafts.push({
        value: charToValueA(ch),
        kind: 'DATA',
        subset: 'A',
        label: formatCharLabel(ch),
        rawText: ch,
      });
    }
  } else if (subset === 'B') {
    for (let i = 0; i < input.length; i++) {
      if (!canEncodeB(input[i])) {
        return {
          valid: false,
          error: `Code 128B는 제어 문자를 지원하지 않습니다. 자동 최적화 또는 Code 128A를 선택해 주세요.`,
          input,
          requestedSubset: subset,
          startSubset: null,
          symbols: [],
          checksum: 0,
          barcodeModules: 0,
          binaryModules: '',
        };
      }
    }
    startSubset = 'B';
    drafts.push({
      value: START_VALUE.B,
      kind: 'START',
      subset: 'B',
      label: 'Start B',
      rawText: '',
    });
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      drafts.push({
        value: charToValueB(ch),
        kind: 'DATA',
        subset: 'B',
        label: formatCharLabel(ch),
        rawText: ch,
      });
    }
  } else if (subset === 'C') {
    if (!/^\d+$/.test(input)) {
      return {
        valid: false,
        error: 'Code 128C는 숫자(0-9)만 인코딩할 수 있습니다.',
        input,
        requestedSubset: subset,
        startSubset: null,
        symbols: [],
        checksum: 0,
        barcodeModules: 0,
        binaryModules: '',
      };
    }
    if (input.length % 2 !== 0) {
      return {
        valid: false,
        error: 'Code 128C는 2자리 숫자 쌍으로 인코딩되므로 짝수 자릿수여야 합니다. (홀수 자릿수는 "자동 최적화"를 사용하세요.)',
        input,
        requestedSubset: subset,
        startSubset: null,
        symbols: [],
        checksum: 0,
        barcodeModules: 0,
        binaryModules: '',
      };
    }
    startSubset = 'C';
    drafts.push({
      value: START_VALUE.C,
      kind: 'START',
      subset: 'C',
      label: 'Start C',
      rawText: '',
    });
    for (let i = 0; i < input.length; i += 2) {
      const pair = input.slice(i, i + 2);
      drafts.push({
        value: Number(pair),
        kind: 'DATA',
        subset: 'C',
        label: pair,
        rawText: pair,
      });
    }
  }

  // Calculate modulo-103 checksum
  let sum = drafts[0].value;
  for (let i = 1; i < drafts.length; i++) {
    sum += i * drafts[i].value;
  }
  const checksum = sum % 103;

  drafts.push({
    value: checksum,
    kind: 'CHECK',
    subset: 'SYS',
    label: `Chk ${checksum}`,
    rawText: '',
  });

  drafts.push({
    value: 106,
    kind: 'STOP',
    subset: 'SYS',
    label: 'Stop',
    rawText: '',
  });

  const symbols: EncodedSymbol[] = drafts.map((d, index) => ({
    index,
    value: d.value,
    pattern: CODE128_PATTERNS[d.value],
    kind: d.kind,
    subset: d.subset,
    label: d.label,
    rawText: d.rawText,
  }));

  const binaryModules = symbols.map((s) => patternToBinary(s.pattern)).join('');

  return {
    valid: true,
    input,
    requestedSubset: subset,
    startSubset,
    symbols,
    checksum,
    barcodeModules: binaryModules.length,
    binaryModules,
  };
}
