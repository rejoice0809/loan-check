import { describe, expect, it } from 'vitest';
import { getNumber, getRule, rules, rulesOf, validateRules, type RuleStatus } from '../src/data/rules.ts';

/**
 * 기획서 '공식 자료로 확인한 기준' 표의 상태를 rules.json 상태로 옮긴 것.
 * 표 상태 → rules.json 상태:
 *   확인됨 → 확정
 *   발표됨, 세부 미정 / 언론 보도로만 확인 → 잠정
 *   미확인 / 확대 내용 미확인 / 2025년 3월 기준, 최신 미확인 → 미확인
 */
const expectedStatus: Record<string, RuleStatus> = {
  // 1주택자 전세대출 보증비율: 확인됨
  'jeonse1house.guaranteeRatio.capital': '확정',
  'jeonse1house.guaranteeRatio.other': '확정',
  // 보증비율 세부: 미확인
  'jeonse1house.guaranteeRatio.agencies': '미확인',
  'jeonse1house.guaranteeRatio.appliesToRenewal': '미확인',
  'jeonse1house.guaranteeRatio.regionBasis': '미확인',
  // 비거주 1주택자 제한·예외: 확인됨
  'jeonse1house.nonResident.restriction': '확정',
  'jeonse1house.nonResident.exceptions': '확정',
  // 청년미래보금자리론 (4억 이하 아파트 외, 연 3조 2년): 확인됨
  'youthBogeumjari.priceCap': '확정',
  'youthBogeumjari.housingType': '확정',
  'youthBogeumjari.program': '확정',
  // 청년미래보금자리론 출시·금리·생애최초 LTV: 발표됨, 세부 미정
  'youthBogeumjari.launch': '잠정',
  'youthBogeumjari.rateDiscount': '잠정',
  'youthBogeumjari.ltvFirstHome.capital': '잠정',
  'youthBogeumjari.ltvFirstHome.other': '잠정',
  // 청년미래보금자리론 LTV 우대 최대 80%: 확인됨
  'youthBogeumjari.ltvMax': '확정',
  // 청년미래보금자리론 대상자: 언론 보도로만 확인
  'youthBogeumjari.maxAge': '잠정',
  'youthBogeumjari.firstHomeRequired': '잠정',
  'youthBogeumjari.incomeLimit': '잠정',
  'youthBogeumjari.newlywedOneEarnerEnough': '잠정',
  'youthBogeumjari.maxArea': '잠정',
  'youthBogeumjari.officetel': '잠정',
  // 청년 전월세결합보증: 발표됨, 세부 미정
  'youthRentGuarantee.guaranteeRatio': '잠정',
  'youthRentGuarantee.maxGuarantee': '잠정',
  'youthRentGuarantee.maxGuaranteeFamily': '잠정',
  'youthRentGuarantee.launch': '잠정',
  // 청년특례 전세대출보증: 보증비율 100%는 확인, 확대 내용 미확인
  'youthSpecialJeonse.guaranteeRatio': '확정',
  'youthSpecialJeonse.expansion': '미확인',
  // 보금자리론 (현행): 확인됨
  'bogeumjari.minAge': '확정',
  'bogeumjari.maxOtherHouses': '확정',
  'bogeumjari.incomeLimit.base': '확정',
  'bogeumjari.incomeLimit.newlywed': '확정',
  'bogeumjari.incomeLimit.newlywedSingleEarner': '확정',
  'bogeumjari.incomeLimit.oneChild': '확정',
  'bogeumjari.incomeLimit.multiChild': '확정',
  'bogeumjari.newlywedYears': '확정',
  'bogeumjari.priceCap': '확정',
  'bogeumjari.maxLoan.base': '확정',
  'bogeumjari.maxLoan.multiChild': '확정',
  'bogeumjari.maxLoan.firstHome': '확정',
  'bogeumjari.ltv.apartment': '확정',
  'bogeumjari.ltv.other': '확정',
  'bogeumjari.ltv.regulatedDeduction': '확정',
  'bogeumjari.realDemand.incomeLimit': '확정',
  'bogeumjari.realDemand.priceCap': '확정',
  'bogeumjari.dti': '확정',
  'bogeumjari.minCreditScore': '확정',
  'bogeumjari.incomeReviewChange': '확정',
  // 청년전용 버팀목: 2025년 3월 기준, 최신 미확인 / 일반 버팀목: 미확인
  'youthBeotimmok.criteria': '미확인',
  'beotimmok.criteria': '미확인',
};

describe('rules.json', () => {
  it('모든 규칙에 기준일·출처 주소·상태·설명이 있다', () => {
    expect(validateRules(rules)).toEqual([]);
  });

  it('규칙 목록과 상태가 기획서 표와 같다', () => {
    const actual = Object.fromEntries(rules.rules.map((r) => [r.id, r.status]));
    expect(actual).toEqual(expectedStatus);
  });

  it('사이트 기준일은 2026-12-23이다', () => {
    expect(rules.asOf).toBe('2026-12-23');
  });

  it('규제지역 목록: 서울 전역 + 경기 12곳 (2026-12-18 유지 발표), 기준일·출처·확정 상태', () => {
    const areas = rules.regulatedAreas;
    expect(areas[0]).toBe('서울 전역(25개 자치구)');
    // 경기 12곳 (구 단위로 셈)
    const gyeonggi = areas.filter((a) => a.startsWith('경기 ')).flatMap((a) => (a.includes('·') ? a.split('·') : [a]));
    expect(gyeonggi).toHaveLength(12);
    const meta = rules.regulatedAreasMeta;
    expect(meta.asOf).toBe('2026-12-18');
    expect(meta.sourceUrl).toMatch(/^https:\/\//);
    expect(meta.moreSources?.[0].url).toMatch(/^https:\/\//);
    expect(meta.status).toBe('확정');
    expect(meta.todo).toBeUndefined();
  });

  it('1차 상품 세 가지의 규칙이 모두 있다', () => {
    expect(rulesOf(rules, 'jeonse1house').length).toBeGreaterThan(0);
    expect(rulesOf(rules, 'bogeumjari').length).toBeGreaterThan(0);
    expect(rulesOf(rules, 'youthBogeumjari').length).toBeGreaterThan(0);
  });

  it('판정 경계값이 기획서와 같다', () => {
    expect(getNumber(rules, 'jeonse1house.guaranteeRatio.capital')).toBe(70);
    expect(getNumber(rules, 'jeonse1house.guaranteeRatio.other')).toBe(80);
    expect(getNumber(rules, 'bogeumjari.priceCap')).toBe(60000);
    expect(getNumber(rules, 'bogeumjari.incomeLimit.base')).toBe(7000);
    expect(getNumber(rules, 'bogeumjari.incomeLimit.newlywed')).toBe(8500);
    expect(getNumber(rules, 'youthBogeumjari.priceCap')).toBe(40000);
    expect(getNumber(rules, 'youthBogeumjari.maxAge')).toBe(39);
    expect(getNumber(rules, 'youthBogeumjari.maxArea')).toBe(85);
  });

  it('비거주 1주택자 예외는 5가지다', () => {
    const { value } = getRule(rules, 'jeonse1house.nonResident.exceptions');
    expect(Array.isArray(value) && value.length).toBe(5);
  });
});

describe('규칙 도우미', () => {
  it('없는 id나 숫자가 아닌 값은 오류를 던진다', () => {
    expect(() => getRule(rules, 'no.such.rule')).toThrow();
    expect(() => getNumber(rules, 'youthBogeumjari.launch')).toThrow();
  });

  it('validateRules는 기준일·출처 누락을 잡아낸다', () => {
    const broken = {
      ...rules,
      rules: [{ ...rules.rules[0], asOf: '', sourceUrl: '' }],
    };
    const problems = validateRules(broken);
    expect(problems.some((p) => p.includes('기준일'))).toBe(true);
    expect(problems.some((p) => p.includes('출처 주소'))).toBe(true);
  });
});
