import { describe, expect, it } from 'vitest';
import { formatNumberInput, parseNumberInput, withCommas } from '../src/wizard/numberFormat.ts';

describe('천 단위 쉼표', () => {
  it('정수에 쉼표를 넣는다', () => {
    expect(withCommas(0)).toBe('0');
    expect(withCommas(5000)).toBe('5,000');
    expect(withCommas(1000000)).toBe('1,000,000');
  });

  it('입력 중인 글자를 쉼표 형식으로 다듬는다', () => {
    expect(formatNumberInput('30000')).toBe('30,000');
    expect(formatNumberInput('3,00,00')).toBe('30,000');
    expect(formatNumberInput('3억')).toBe('3');
    expect(formatNumberInput('')).toBe('');
    expect(formatNumberInput('abc')).toBe('');
  });

  it('쉼표가 있는 글자를 숫자로 바꾼다', () => {
    expect(parseNumberInput('30,000')).toBe(30000);
    expect(parseNumberInput('0')).toBe(0);
    expect(parseNumberInput('')).toBeUndefined();
    expect(parseNumberInput(',')).toBeUndefined();
  });
});

describe('소수 입력 (전용면적)', () => {
  it('숫자와 점 하나만 남긴다', () => {
    expect(formatNumberInput('84.97', true)).toBe('84.97');
    expect(formatNumberInput('84.9.7', true)).toBe('84.97');
    expect(formatNumberInput('84㎡', true)).toBe('84');
  });

  it('소수를 숫자로 바꾼다', () => {
    expect(parseNumberInput('84.97', true)).toBe(84.97);
    expect(parseNumberInput('.', true)).toBeUndefined();
    expect(parseNumberInput('', true)).toBeUndefined();
  });
});
