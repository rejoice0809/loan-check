import { getNumber, type RulesData } from '../data/rules.ts';
import { formatManwon } from './format.ts';
import {
  ALWAYS_BANK_CHECKS,
  assertNonNegative,
  householdIncome,
  type JudgeResult,
  type PurchaseInput,
} from './types.ts';

export type BogeumjariInput = PurchaseInput;

const ID = {
  minAge: 'bogeumjari.minAge',
  priceCap: 'bogeumjari.priceCap',
  maxOtherHouses: 'bogeumjari.maxOtherHouses',
  incomeBase: 'bogeumjari.incomeLimit.base',
  incomeNewlywed: 'bogeumjari.incomeLimit.newlywed',
  incomeNewlywedSingle: 'bogeumjari.incomeLimit.newlywedSingleEarner',
  incomeOneChild: 'bogeumjari.incomeLimit.oneChild',
  incomeMultiChild: 'bogeumjari.incomeLimit.multiChild',
  maxLoanBase: 'bogeumjari.maxLoan.base',
  maxLoanMultiChild: 'bogeumjari.maxLoan.multiChild',
  maxLoanFirstHome: 'bogeumjari.maxLoan.firstHome',
  ltvApartment: 'bogeumjari.ltv.apartment',
  ltvOther: 'bogeumjari.ltv.other',
  ltvDeduction: 'bogeumjari.ltv.regulatedDeduction',
  realDemandIncome: 'bogeumjari.realDemand.incomeLimit',
  realDemandPrice: 'bogeumjari.realDemand.priceCap',
  dti: 'bogeumjari.dti',
  creditScore: 'bogeumjari.minCreditScore',
} as const;

/** 가구 유형에 맞는 연소득 상한 (만원). 해당하는 기준 중 가장 높은 값을 씁니다. */
export function bogeumjariIncomeLimit(input: PurchaseInput, rules: RulesData): number {
  const limits = [getNumber(rules, ID.incomeBase)];
  if (input.marital === 'newlywed') limits.push(getNumber(rules, ID.incomeNewlywed));
  if (input.minorChildren === 1) limits.push(getNumber(rules, ID.incomeOneChild));
  if (input.minorChildren >= 2) limits.push(getNumber(rules, ID.incomeMultiChild));
  return Math.max(...limits);
}

/** 최대한도 (만원). 해당하는 기준 중 가장 높은 값을 씁니다. */
export function bogeumjariMaxLoan(input: PurchaseInput, rules: RulesData): number {
  const limits = [getNumber(rules, ID.maxLoanBase)];
  if (input.minorChildren >= 2) limits.push(getNumber(rules, ID.maxLoanMultiChild));
  if (input.firstHome) limits.push(getNumber(rules, ID.maxLoanFirstHome));
  return Math.max(...limits);
}

/** 실수요자: 구입용, 무주택, 6억원 이하, 부부합산 7천만원 이하 */
function isRealDemand(input: PurchaseInput, rules: RulesData): boolean {
  return (
    input.houseCount === 0 &&
    input.price <= getNumber(rules, ID.realDemandPrice) &&
    householdIncome(input) <= getNumber(rules, ID.realDemandIncome)
  );
}

/** 적용 LTV (%). 아파트 70%·기타주택 65%, 규제지역이면 10%p 차감(생애최초·실수요자는 미차감) */
export function bogeumjariLtv(input: PurchaseInput, rules: RulesData): { ltv: number; deducted: boolean } {
  const baseLtv = getNumber(rules, input.houseType === 'apartment' ? ID.ltvApartment : ID.ltvOther);
  const deducted = input.regulated && !input.firstHome && !isRealDemand(input, rules);
  return { ltv: deducted ? baseLtv - getNumber(rules, ID.ltvDeduction) : baseLtv, deducted };
}

/** 예상 한도 = min(최대한도, 집값 × LTV), 만원 미만은 버림 */
export function bogeumjariEstimatedLimit(input: PurchaseInput, rules: RulesData): number {
  const { ltv } = bogeumjariLtv(input, rules);
  return Math.floor(Math.min(bogeumjariMaxLoan(input, rules), (input.price * ltv) / 100));
}

/**
 * 보금자리론 (현행 HF 기준) 예비 판정.
 * 기획서 판정 표를 위에서부터 차례로 보고, 처음 걸리는 줄의 결과를 씁니다.
 */
export function judgeBogeumjari(input: BogeumjariInput, rules: RulesData): JudgeResult {
  assertNonNegative({
    '만 나이': input.age,
    '본인 연소득': input.incomeSelf,
    '배우자 연소득': input.incomeSpouse,
    '집값': input.price,
    '전용면적': input.area,
  });

  const bankChecks = [
    `총부채상환비율(DTI) ${getNumber(rules, ID.dti)}% 이내인지`,
    `신용평가(CB)점수 ${getNumber(rules, ID.creditScore)}점 이상인지`,
    ...ALWAYS_BANK_CHECKS,
  ];
  if (input.houseType === 'officetel') {
    bankChecks.unshift('오피스텔이 보금자리론 대상 주택인지');
  }

  // 1. 만 19세 미만
  const minAge = getNumber(rules, ID.minAge);
  if (input.age < minAge) {
    return { level: 'hard', row: 1, reasons: [`보금자리론은 민법상 성년(만 ${minAge}세 이상)만 신청할 수 있어요.`], bankChecks };
  }

  // 2. 집값 6억원 초과
  const priceCap = getNumber(rules, ID.priceCap);
  if (input.price > priceCap) {
    return {
      level: 'hard',
      row: 2,
      reasons: [`보금자리론은 주택가격 ${formatManwon(priceCap)} 이하만 대상이에요.`],
      bankChecks,
    };
  }

  // 3. 사려는 집 빼고 2채 이상
  const maxOther = getNumber(rules, ID.maxOtherHouses);
  if (input.houseCount > maxOther) {
    return {
      level: 'hard',
      row: 3,
      reasons: ['보금자리론은 사려는 집을 빼고 무주택이거나 1주택이어야 해요.'],
      bankChecks,
    };
  }

  // 4. 연소득이 가구 유형 기준 초과 (신혼은 본인 7천만원 이하면 통과)
  const income = householdIncome(input);
  const incomeLimit = bogeumjariIncomeLimit(input, rules);
  const newlywedSingleEarnerPass =
    input.marital === 'newlywed' && input.incomeSelf <= getNumber(rules, ID.incomeNewlywedSingle);
  if (income > incomeLimit && !newlywedSingleEarnerPass) {
    const reasons = [
      `${input.marital === 'single' ? '본인' : '부부합산'} 연소득 ${formatManwon(income)}이 기준 ${formatManwon(incomeLimit)}을 넘어요.`,
    ];
    // 판정은 입력한 본인을 신청인(채무자)으로 봄. 배우자가 기준 이하면 배우자 신청을 안내 (HF: 부부 중 1인(채무자))
    const singleLimit = getNumber(rules, ID.incomeNewlywedSingle);
    const spouseCanApply = input.marital === 'newlywed' && input.incomeSpouse <= singleLimit;
    if (spouseCanApply) {
      reasons.push(
        `다만 배우자 연소득이 ${formatManwon(singleLimit)} 이하라서, 배우자가 신청인(채무자)으로 신청하면 신혼 소득 요건을 충족할 수 있어요.`,
      );
    }
    return {
      level: 'hard',
      row: 4,
      reasons,
      bankChecks: spouseCanApply ? ['배우자를 신청인(채무자)으로 할 때의 조건과 필요 서류', ...bankChecks] : bankChecks,
    };
  }

  const estimatedLimit = bogeumjariEstimatedLimit(input, rules);
  const reasons = limitReasons(input, rules, estimatedLimit);
  if (newlywedSingleEarnerPass && income > incomeLimit) {
    reasons.unshift(
      `부부합산 연소득은 기준을 넘지만, 신혼은 신청인(채무자)인 본인 연소득이 ${formatManwon(getNumber(rules, ID.incomeNewlywedSingle))} 이하면 소득 요건을 인정해요.`,
    );
  }

  // 5. 사려는 집 빼고 1주택
  if (input.houseCount === 1) {
    return {
      level: 'check',
      row: 5,
      reasons: ['1주택자는 기존 주택 처분 조건 등을 지켜야 받을 수 있어요.', ...reasons],
      bankChecks: ['기존 주택 처분 조건과 기한', ...bankChecks],
      estimatedLimit,
    };
  }

  // 6. 위에 안 걸림
  return {
    level: 'high',
    row: 6,
    reasons: ['나이·집값·주택 수·소득 기준을 모두 충족해요.', ...reasons],
    bankChecks,
    estimatedLimit,
  };
}

function limitReasons(input: PurchaseInput, rules: RulesData, estimatedLimit: number): string[] {
  const maxLoan = bogeumjariMaxLoan(input, rules);
  const { ltv, deducted } = bogeumjariLtv(input, rules);
  const ltvText = deducted ? `LTV ${ltv}%(규제지역 ${getNumber(rules, ID.ltvDeduction)}%p 차감)` : `LTV ${ltv}%`;
  return [
    `예상 한도는 ${formatManwon(estimatedLimit)}이에요. 최대한도 ${formatManwon(maxLoan)}과 집값 × ${ltvText} 중 작은 값이에요.`,
  ];
}
