import { getNumber, getRule, isTentative, type RuleOption, type RulesData } from '../data/rules.ts';
import { ALWAYS_BANK_CHECKS, type JudgeResult } from './types.ts';

/** 비거주 1주택자 제한 예외 코드 (rules.json의 jeonse1house.nonResident.exceptions와 같음) */
export type NonResidentException =
  | 'legalResidenceDuty'
  | 'existingLeaseSuccession'
  | 'depositNotReturned'
  | 'shortExtensionForMoveOut'
  | 'bankCommitteeApproval';

export interface Jeonse1HouseInput {
  /** 현재 보유 주택 수 (부부 합산). 2는 '2채 이상' */
  houseCount: 0 | 1 | 2;
  /** 보유 주택 위치·유형 (1주택자만 의미 있음) */
  ownedHouse: 'capitalApartment' | 'other';
  /** 보유 주택에 세를 놓았는지 (직계존비속에게 임대한 경우는 false) */
  rentedOut: boolean;
  /** 본인·배우자 중 한 명이라도 보유 주택에 살아 본 적이 있는지 */
  everLived: boolean;
  /** 해당하는 비거주 1주택자 예외 (없으면 null) */
  exception: NonResidentException | null;
  /** 전셋집 지역 */
  jeonseRegion: 'capital' | 'other';
  /** 전세대출 희망액 (만원) */
  loanAmount: number;
  /** 신규 대출인지 만기연장인지 */
  loanType: 'new' | 'renewal';
}

const ID = {
  ratioCapital: 'jeonse1house.guaranteeRatio.capital',
  ratioOther: 'jeonse1house.guaranteeRatio.other',
  agencies: 'jeonse1house.guaranteeRatio.agencies',
  renewal: 'jeonse1house.guaranteeRatio.appliesToRenewal',
  regionBasis: 'jeonse1house.guaranteeRatio.regionBasis',
  exceptions: 'jeonse1house.nonResident.exceptions',
} as const;

const INTERPRETATION_PENDING = '기준 해석 확인 중';

/**
 * 1주택자 전세대출 (2027년 1월 1일부터) 예비 판정.
 * 기획서 판정 표를 위에서부터 차례로 보고, 처음 걸리는 줄의 결과를 씁니다.
 */
export function judgeJeonse1House(input: Jeonse1HouseInput, rules: RulesData): JudgeResult {
  if (!Number.isFinite(input.loanAmount) || input.loanAmount < 0) {
    throw new RangeError('전세대출 희망액은 0 이상의 숫자(만원)여야 해요.');
  }
  const bankChecks = [...ALWAYS_BANK_CHECKS];

  // 1. 보유 주택 0채
  if (input.houseCount === 0) {
    return {
      level: 'na',
      row: 1,
      reasons: [
        '무주택자는 이번 1주택자 전세대출 변경 대상이 아니에요.',
        '무주택자 전세대출 기준을 확인해 보세요.',
      ],
      bankChecks,
    };
  }

  // 2. 보유 주택 2채 이상
  if (input.houseCount >= 2) {
    return {
      level: 'hard',
      row: 2,
      reasons: [
        '다주택자는 이번 변경 전부터 전세대출 제한 대상이었어요.',
        '구체적인 가능 여부는 은행에서 확인해야 해요.',
      ],
      bankChecks: ['다주택자 전세대출 가능 여부와 조건', ...bankChecks],
    };
  }

  // 3·4. 수도권·규제지역 아파트를 세 놓고 부부 모두 산 적 없는 비거주 1주택자
  const nonResident = input.ownedHouse === 'capitalApartment' && input.rentedOut && !input.everLived;
  if (nonResident && input.exception === null) {
    return {
      level: 'hard',
      row: 3,
      reasons: [
        '수도권·규제지역 아파트를 세 놓고 본인·배우자 모두 살아 본 적이 없으면, 2027년 1월 1일부터 전세대출이 제한돼요.',
        '신규 대출과 만기연장 모두 제한 대상이에요.',
      ],
      bankChecks: ['비거주 1주택자 예외(실거주 의무, 기존 임대차 승계, 보증금 미반환, 퇴거 일정 조정, 은행 여신심사위원회 인정)에 해당하는지', ...bankChecks],
    };
  }
  if (nonResident && input.exception !== null) {
    const label = exceptionLabel(rules, input.exception);
    const reasons = [
      '비거주 1주택자 전세대출 제한 대상이지만, 예외에 해당할 수 있어요.',
      `해당 예외: ${label}`,
    ];
    if (input.exception === 'shortExtensionForMoveOut') {
      reasons.push('단기 연장 예외는 인정 기간이 짧을 수 있어요(예: 6개월 이내).');
    }
    return {
      level: 'check',
      row: 4,
      reasons,
      bankChecks: [`'${label}'에 해당함을 보여 줄 서류의 종류`, '예외로 인정되는 대출 기간', ...bankChecks],
    };
  }

  // 5·6. 그 밖의 1주택자: 전셋집 지역에 따라 보증비율 70% 또는 80%
  const basis = getRule(rules, ID.regionBasis);
  if (basis.value !== 'jeonseLocation') {
    // 공식 해석이 '보유 주택 기준'으로 확인되면 입력 항목과 이 함수를 함께 고쳐야 합니다.
    throw new Error(`보증비율 지역 기준(${String(basis.value)})이 바뀌었어요. 판정 함수를 고쳐야 해요.`);
  }
  const capital = input.jeonseRegion === 'capital';
  const ratio = getNumber(rules, capital ? ID.ratioCapital : ID.ratioOther);
  const guaranteeAmount = Math.floor((input.loanAmount * ratio) / 100);

  const reasons = [
    `${capital ? '수도권·규제지역' : '수도권·규제지역 외 지역'} 전셋집이라 2027년 1월 1일부터 보증비율이 ${ratio}%예요.`,
    `대출 희망액 ${formatManwon(input.loanAmount)} 중 보증이 덮는 금액은 ${formatManwon(guaranteeAmount)}이에요. 은행 한도가 줄 수 있어요.`,
  ];
  if (isTentative(basis)) {
    reasons.push(`'수도권·규제지역'을 전셋집 소재지 기준으로 봤어요(${INTERPRETATION_PENDING}).`);
  }
  const renewal = getRule(rules, ID.renewal);
  if (input.loanType === 'renewal' && isTentative(renewal)) {
    reasons.push(`만기연장에도 같은 보증비율이 바로 적용되는지는 ${INTERPRETATION_PENDING}이에요.`);
  }

  const extraChecks: string[] = ['실제 대출 한도(보증비율 축소로 줄어들 수 있음)'];
  if (isTentative(getRule(rules, ID.agencies))) {
    extraChecks.push('이용할 보증기관(HUG·HF·SGI)에 같은 보증비율이 적용되는지');
  }

  return {
    level: 'high',
    row: capital ? 5 : 6,
    reasons,
    bankChecks: [...extraChecks, ...bankChecks],
    guaranteeAmount,
  };
}

function exceptionLabel(rules: RulesData, code: NonResidentException): string {
  const options = getRule(rules, ID.exceptions).value as RuleOption[];
  const found = options.find((o) => o.code === code);
  if (!found) throw new Error(`rules.json에 예외 코드 '${code}'가 없어요.`);
  return found.label;
}

/** 만원 단위 금액을 '1억 2,000만원' 형태로 */
export function formatManwon(manwon: number): string {
  const eok = Math.floor(manwon / 10000);
  const rest = manwon % 10000;
  if (eok === 0) return `${rest.toLocaleString('ko-KR')}만원`;
  if (rest === 0) return `${eok}억원`;
  return `${eok}억 ${rest.toLocaleString('ko-KR')}만원`;
}
