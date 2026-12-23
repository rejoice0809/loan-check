/** 정수에 천 단위 쉼표를 넣습니다. 예: 30000 → '30,000' */
export function withCommas(n: number): string {
  return Math.trunc(n).toLocaleString('en-US');
}

/**
 * 입력 칸의 글자를 숫자로 바꿉니다. 비어 있거나 숫자가 없으면 undefined.
 * decimal이 아니면 숫자 외 글자(쉼표 등)를 모두 버립니다.
 */
export function parseNumberInput(text: string, decimal = false): number | undefined {
  if (decimal) {
    const cleaned = text.replace(/[^\d.]/g, '');
    const [int, ...rest] = cleaned.split('.');
    const normalized = rest.length ? `${int}.${rest.join('')}` : int;
    if (normalized === '' || normalized === '.') return undefined;
    const n = Number(normalized);
    return Number.isFinite(n) ? n : undefined;
  }
  const digits = text.replace(/\D/g, '');
  if (digits === '') return undefined;
  return Number(digits);
}

/** 입력 중인 글자를 화면 표시용으로 다듬습니다. 정수는 쉼표, 소수는 숫자와 점만 남깁니다. */
export function formatNumberInput(text: string, decimal = false): string {
  if (decimal) {
    const cleaned = text.replace(/[^\d.]/g, '');
    const [int, ...rest] = cleaned.split('.');
    return rest.length ? `${int}.${rest.join('')}` : int;
  }
  const n = parseNumberInput(text);
  return n === undefined ? '' : withCommas(n);
}
