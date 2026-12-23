import rulesJson from './rules.json';

/** 기준의 확인 상태. 화면의 '잠정'·'확인 중' 표시는 이 값에서 만듭니다. */
export type RuleStatus = '확정' | '잠정' | '미확인';

export const RULE_STATUSES: readonly RuleStatus[] = ['확정', '잠정', '미확인'];

/** 기준이 속한 상품 */
export type ProductId =
  | 'jeonse1house' // 1주택자 전세대출 (1차)
  | 'bogeumjari' // 보금자리론 (1차)
  | 'youthBogeumjari' // 청년미래보금자리론 (1차, 잠정)
  | 'youthRentGuarantee' // 청년 전월세결합보증 (2차)
  | 'youthSpecialJeonse' // 청년특례 전세대출보증 (참고)
  | 'youthBeotimmok' // 청년전용 버팀목전세자금 (2차)
  | 'beotimmok'; // 일반 버팀목전세자금 (2차)

/** 선택지형 값 (예: 비거주 1주택자 예외 목록) */
export interface RuleOption {
  code: string;
  label: string;
}

export type RuleValue = number | boolean | string | string[] | RuleOption[] | null;

/** 금액은 만원, 비율은 %, 비율 차이는 %p */
export type RuleUnit = '만원' | '%' | '%p' | '세' | '㎡' | '점' | '년' | '채';

export interface SourceLink {
  title: string;
  url: string;
}

export interface Rule {
  /** 고유 이름. 판정 함수가 이 이름으로 값을 찾습니다. */
  id: string;
  product: ProductId;
  /** 화면에 보일 짧은 이름 */
  label: string;
  /** 값. 확인하지 못한 값은 null */
  value: RuleValue;
  unit: RuleUnit | null;
  /** 기준일 (발표일 또는 열람일, YYYY-MM-DD) */
  asOf: string;
  /** 시행일 (YYYY-MM-DD), 있는 경우만 */
  effectiveFrom?: string;
  sourceTitle: string;
  sourceUrl: string;
  moreSources?: SourceLink[];
  status: RuleStatus;
  description: string;
  /** 확인 상태에 대한 보충 설명 */
  note?: string;
}

export interface RegulatedAreasMeta {
  asOf: string | null;
  sourceTitle: string | null;
  sourceUrl: string | null;
  status: RuleStatus;
  moreSources?: SourceLink[];
  note?: string;
  todo?: string;
}

export interface RulesData {
  /** 사이트 전체 기준일. 면책 문구에 들어갑니다. */
  asOf: string;
  statusGuide: Record<RuleStatus, string>;
  rules: Rule[];
  /** 현재 규제지역 목록 (아직 비어 있음, TODO) */
  regulatedAreas: string[];
  regulatedAreasMeta: RegulatedAreasMeta;
}

/** 사이트가 쓰는 기준 데이터 */
export const rules: RulesData = rulesJson as RulesData;

/** id로 규칙을 찾습니다. 없으면 오류를 던집니다. */
export function getRule(data: RulesData, id: string): Rule {
  const rule = data.rules.find((r) => r.id === id);
  if (!rule) throw new Error(`rules.json에 '${id}' 규칙이 없어요.`);
  return rule;
}

/** 숫자 값을 가진 규칙의 값을 돌려줍니다. 숫자가 아니면 오류를 던집니다. */
export function getNumber(data: RulesData, id: string): number {
  const { value } = getRule(data, id);
  if (typeof value !== 'number') throw new Error(`'${id}' 규칙의 값이 숫자가 아니에요.`);
  return value;
}

/** 상품의 규칙 목록 */
export function rulesOf(data: RulesData, product: ProductId): Rule[] {
  return data.rules.filter((r) => r.product === product);
}

/** 확정이 아닌(잠정·미확인) 규칙인지 */
export function isTentative(rule: Rule): boolean {
  return rule.status !== '확정';
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 데이터가 지켜야 할 조건을 검사해 문제 목록을 돌려줍니다(빈 배열이면 통과).
 * 모든 규칙은 기준일·출처 주소·올바른 상태를 가져야 합니다.
 */
export function validateRules(data: RulesData): string[] {
  const problems: string[] = [];
  if (!DATE.test(data.asOf)) problems.push(`사이트 기준일 형식 오류: ${data.asOf}`);

  const seen = new Set<string>();
  for (const r of data.rules) {
    if (seen.has(r.id)) problems.push(`${r.id}: id 중복`);
    seen.add(r.id);
    if (!DATE.test(r.asOf)) problems.push(`${r.id}: 기준일 없음 또는 형식 오류`);
    if (r.effectiveFrom !== undefined && !DATE.test(r.effectiveFrom)) problems.push(`${r.id}: 시행일 형식 오류`);
    if (!/^https:\/\/\S+$/.test(r.sourceUrl)) problems.push(`${r.id}: 출처 주소 없음 또는 https 아님`);
    if (!r.sourceTitle.trim()) problems.push(`${r.id}: 출처 이름 없음`);
    if (!RULE_STATUSES.includes(r.status)) problems.push(`${r.id}: 상태 값 오류 (${r.status})`);
    if (!r.description.trim()) problems.push(`${r.id}: 설명 없음`);
    if (r.value === null && r.status === '확정') problems.push(`${r.id}: 값이 비었는데 상태가 확정`);
    for (const s of r.moreSources ?? []) {
      if (!/^https:\/\/\S+$/.test(s.url)) problems.push(`${r.id}: 추가 출처 주소 오류`);
    }
  }
  return problems;
}
