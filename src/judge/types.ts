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
}

/** 입력받지 않는 항목: 어떤 결과든 '은행 확인 필요'에 항상 넣습니다. */
export const ALWAYS_BANK_CHECKS: readonly string[] = [
  '신용점수와 연체 기록',
  '기존 대출을 포함한 총부채원리금상환비율(DSR)',
];
