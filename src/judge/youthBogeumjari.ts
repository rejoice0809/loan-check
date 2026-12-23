import { getNumber, getRule, type RulesData } from '../data/rules.ts';
import { formatManwon } from './format.ts';
import {
  ALWAYS_BANK_CHECKS,
  assertNonNegative,
  householdIncome,
  type JudgeResult,
  type PurchaseInput,
} from './types.ts';

export type YouthBogeumjariInput = PurchaseInput;

export const TENTATIVE_TAG = '(잠정 기준)';

const ID = {
  priceCap: 'youthBogeumjari.priceCap',
  maxAge: 'youthBogeumjari.maxAge',
  /** 최소 나이는 보금자리론과 같은 민법상 성년(만 19세)을 씁니다. */
  minAge: 'bogeumjari.minAge',
  firstHome: 'youthBogeumjari.firstHomeRequired',
  incomeLimit: 'youthBogeumjari.incomeLimit',
  newlywedOneEarner: 'youthBogeumjari.newlywedOneEarnerEnough',
  maxArea: 'youthBogeumjari.maxArea',
  officetel: 'youthBogeumjari.officetel',
  launch: 'youthBogeumjari.launch',
} as const;

/** rules.json에서 그 규칙의 상태가 '잠정'이면 문장 끝에 '(잠정 기준)'을 붙입니다. */
function tag(rules: RulesData, ruleIds: string[], text: string): string {
  const tentative = ruleIds.some((id) => getRule(rules, id).status === '잠정');
  return tentative ? `${text} ${TENTATIVE_TAG}` : text;
}

/**
 * 소득 기준 초과인지: 미혼은 본인, 기혼은 부부합산.
 * 신혼은 소득이 있는 사람만 따져서, 그 사람들이 모두 기준을 넘으면 초과입니다.
 * (소득이 없는 배우자를 '기준 이하인 1명'으로 세지 않음. 예: 본인 2억원·배우자 0원 → 초과)
 */
export function overIncome(input: PurchaseInput, limit: number): boolean {
  if (input.marital === 'newlywed') {
    const earners = [input.incomeSelf, input.incomeSpouse].filter((v) => v > 0);
    return earners.length > 0 && earners.every((v) => v > limit);
  }
  return householdIncome(input) > limit;
}

/**
 * 청년미래보금자리론 (잠정, 출시 전) 예비 판정.
 * 기획서 판정 표를 위에서부터 차례로 보고, 처음 걸리는 줄의 결과를 씁니다.
 */
export function judgeYouthBogeumjari(input: YouthBogeumjariInput, rules: RulesData): JudgeResult {
  assertNonNegative({
    '만 나이': input.age,
    '본인 연소득': input.incomeSelf,
    '배우자 연소득': input.incomeSpouse,
    '집값': input.price,
    '전용면적': input.area,
  });

  const bankChecks = ['출시 때 확정되는 공식 대상 요건', ...ALWAYS_BANK_CHECKS];

  // 1. 아파트 → 이 상품 대상 아님 (보금자리론으로 연결)
  if (input.houseType === 'apartment') {
    return {
      level: 'na',
      row: 1,
      reasons: ['청년미래보금자리론은 아파트 외 주택이 대상이에요.', '아파트는 보금자리론 기준으로 확인해 보세요.'],
      bankChecks,
    };
  }

  // 2. 집값 4억원 초과
  const priceCap = getNumber(rules, ID.priceCap);
  if (input.price > priceCap) {
    return {
      level: 'hard',
      row: 2,
      reasons: [tag(rules, [ID.priceCap], `청년미래보금자리론은 ${formatManwon(priceCap)} 이하 주택이 대상이에요.`)],
      bankChecks,
    };
  }

  // 3. 만 40세 이상 (보도 기준), 또는 만 19세 미만 (민법상 성년)
  const maxAge = getNumber(rules, ID.maxAge);
  const minAge = getNumber(rules, ID.minAge);
  if (input.age < minAge) {
    return {
      level: 'hard',
      row: 3,
      reasons: [`만 ${minAge}세 이상(민법상 성년)만 신청할 수 있어요.`],
      bankChecks,
    };
  }
  if (input.age > maxAge) {
    return {
      level: 'hard',
      row: 3,
      reasons: [tag(rules, [ID.maxAge], `만 ${maxAge}세 이하만 대상이에요.`)],
      bankChecks,
    };
  }

  // 4. 생애최초 아님 (보도 기준)
  if (getRule(rules, ID.firstHome).value === true && !input.firstHome) {
    return {
      level: 'hard',
      row: 4,
      reasons: [tag(rules, [ID.firstHome], '생애최초로 집을 사는 경우만 대상이에요.')],
      bankChecks,
    };
  }

  // 5. 연소득 7천만원 초과, 신혼이면 둘 다 초과 (보도 기준)
  const incomeLimit = getNumber(rules, ID.incomeLimit);
  if (overIncome(input, incomeLimit)) {
    const text =
      input.marital === 'newlywed'
        ? input.incomeSelf > 0 && input.incomeSpouse > 0
          ? `신혼부부 두 사람 모두 연소득이 ${formatManwon(incomeLimit)}을 넘어요. 한 명만 기준 이하여도 돼요.`
          : `신혼부부 중 소득이 있는 사람의 연소득이 ${formatManwon(incomeLimit)}을 넘어요.`
        : `${input.marital === 'single' ? '본인' : '부부합산'} 연소득이 ${formatManwon(incomeLimit)}을 넘어요.`;
    return {
      level: 'hard',
      row: 5,
      reasons: [tag(rules, [ID.incomeLimit, ID.newlywedOneEarner], text)],
      bankChecks,
    };
  }

  // 6. 전용 85㎡ 초과 (보도 기준)
  const maxArea = getNumber(rules, ID.maxArea);
  if (input.area > maxArea) {
    return {
      level: 'hard',
      row: 6,
      reasons: [tag(rules, [ID.maxArea], `전용면적 ${maxArea}㎡ 이하만 대상이에요.`)],
      bankChecks,
    };
  }

  // 7. 오피스텔 → 확인 필요 (법 개정 추진 중)
  if (input.houseType === 'officetel') {
    return {
      level: 'check',
      row: 7,
      reasons: [tag(rules, [ID.officetel], '오피스텔을 대상에 넣는 법 개정이 추진 중이라, 출시 때 포함되는지 확인해야 해요.')],
      bankChecks: ['오피스텔 포함 여부(법 개정 결과)', ...bankChecks],
    };
  }

  // 8. 위에 안 걸림 → 출시되면 가능성 높음 (잠정)
  return {
    level: 'high',
    row: 8,
    // 출시 전 안내 문구는 결과 카드의 면책 문구(PRE_LAUNCH_NOTE)에 붙습니다.
    reasons: [tag(rules, [ID.launch], '지금 알려진 기준을 모두 충족해요. 출시되면 받을 가능성이 높아요.')],
    bankChecks,
  };
}
