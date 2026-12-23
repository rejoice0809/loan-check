/** 판정 단계: 가능성 높음 / 확인 필요 / 어려움 / 이 상품(변경) 대상 아님 */
export type JudgeLevel = 'high' | 'check' | 'hard' | 'na';

/** 모든 판정 함수가 돌려주는 결과 형식 */
export interface JudgeResult {
  level: JudgeLevel;
  /** 기획서 판정 표에서 걸린 줄 번호 (1부터) */
  row: number;
  /** 결과의 이유 (화면에 2~4줄) */
  reasons: string[];
  /** 은행·보증기관에서 꼭 확인할 것 */
  bankChecks: string[];
  /** 보증이 덮는 금액 (만원), 1주택자 전세대출만 */
  guaranteeAmount?: number;
  /** 예상 한도 (만원), 보금자리론만 */
  estimatedLimit?: number;
}

/** 입력받지 않는 항목: 어떤 결과든 '은행 확인 필요'에 항상 넣습니다. */
export const ALWAYS_BANK_CHECKS: readonly string[] = [
  '신용점수와 연체 기록',
  '기존 대출을 포함한 총부채원리금상환비율(DSR)',
];

/** 집을 사는 상품(보금자리론·청년미래보금자리론)이 함께 쓰는 입력 */
export interface PurchaseInput {
  /** 만 나이 */
  age: number;
  /** 미혼 / 신혼(혼인신고 7년 이내·결혼 예정) / 기혼 */
  marital: 'single' | 'newlywed' | 'married';
  /** 미성년 자녀 수. 2는 '2명 이상' */
  minorChildren: 0 | 1 | 2;
  /** 본인 연소득 (만원) */
  incomeSelf: number;
  /** 배우자 연소득 (만원). 미혼이면 쓰지 않음 */
  incomeSpouse: number;
  /** 현재 보유 주택 수 (부부 합산, 사려는 집 제외). 2는 '2채 이상' */
  houseCount: 0 | 1 | 2;
  /** 생애최초 구입인지 */
  firstHome: boolean;
  /** 사려는 집 가격 (만원). 소수도 받음(예: 60000.0001 = 6억 1원) */
  price: number;
  /** 사려는 집 유형 */
  houseType: 'apartment' | 'nonApartment' | 'officetel';
  /** 사려는 집 전용면적 (㎡) */
  area: number;
  /** 사려는 집이 규제지역에 있는지 */
  regulated: boolean;
}

/** 숫자 입력이 0 이상의 유한한 수인지 검사합니다. */
export function assertNonNegative(fields: Record<string, number>): void {
  for (const [name, v] of Object.entries(fields)) {
    if (!Number.isFinite(v) || v < 0) throw new RangeError(`${name}은(는) 0 이상의 숫자여야 해요.`);
  }
}

/** 미혼은 본인 소득, 신혼·기혼은 부부합산 소득 (만원) */
export function householdIncome(input: PurchaseInput): number {
  return input.marital === 'single' ? input.incomeSelf : input.incomeSelf + input.incomeSpouse;
}
