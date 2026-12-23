import { describe, expect, it } from 'vitest';
import { rules, type RulesData } from '../src/data/rules.ts';
import { formatManwon } from '../src/judge/format.ts';
import { judgeJeonse1House, type Jeonse1HouseInput } from '../src/judge/jeonse1house.ts';

/** 그 밖의 1주택자(표 5·6줄)에 해당하는 기본 입력 */
const base: Jeonse1HouseInput = {
  houseCount: 1,
  ownedHouse: 'other',
  rentedOut: false,
  everLived: false,
  exception: null,
  jeonseRegion: 'capital',
  loanAmount: 30000,
  loanType: 'new',
};

/** 표 3줄: 수도권·규제지역 아파트 세 놓음 + 부부 모두 거주 이력 없음 */
const nonResident: Jeonse1HouseInput = {
  ...base,
  ownedHouse: 'capitalApartment',
  rentedOut: true,
  everLived: false,
};

const judge = (patch: Partial<Jeonse1HouseInput>) => judgeJeonse1House({ ...base, ...patch }, rules);

/** 규칙 값 하나를 바꾼 rules 복사본 */
function withRule(id: string, patch: Partial<RulesData['rules'][number]>): RulesData {
  return { ...rules, rules: rules.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) };
}

describe('1주택자 전세대출 판정 표', () => {
  it('1줄: 보유 주택 0채 → 이번 변경 대상 아님', () => {
    const r = judge({ houseCount: 0 });
    expect(r).toMatchObject({ level: 'na', row: 1 });
    expect(r.reasons.join()).toContain('무주택자 전세대출 기준');
    expect(r.guaranteeAmount).toBeUndefined();
  });

  it('1줄은 다른 입력보다 먼저 본다 (0채면 비거주 조건이어도 대상 아님)', () => {
    expect(judgeJeonse1House({ ...nonResident, houseCount: 0 }, rules)).toMatchObject({ level: 'na', row: 1 });
  });

  it('2줄: 보유 주택 2채 이상 → 어려움', () => {
    const r = judge({ houseCount: 2 });
    expect(r).toMatchObject({ level: 'hard', row: 2 });
    expect(r.reasons.join()).toContain('다주택자');
    expect(r.guaranteeAmount).toBeUndefined();
  });

  it('3줄: 수도권·규제지역 아파트 + 세 놓음 + 부부 모두 거주 이력 없음 + 예외 없음 → 어려움', () => {
    const r = judgeJeonse1House(nonResident, rules);
    expect(r).toMatchObject({ level: 'hard', row: 3 });
    expect(r.reasons.join()).toContain('신규 대출과 만기연장 모두');
  });

  it('3줄은 만기연장이어도 어려움', () => {
    expect(judgeJeonse1House({ ...nonResident, loanType: 'renewal' }, rules)).toMatchObject({ level: 'hard', row: 3 });
  });

  it.each([
    'legalResidenceDuty',
    'existingLeaseSuccession',
    'depositNotReturned',
    'shortExtensionForMoveOut',
    'bankCommitteeApproval',
  ] as const)('4줄: 3줄 조건 + 예외(%s) → 확인 필요, 예외 이름 표시', (exception) => {
    const r = judgeJeonse1House({ ...nonResident, exception }, rules);
    expect(r).toMatchObject({ level: 'check', row: 4 });
    const option = (rules.rules.find((x) => x.id === 'jeonse1house.nonResident.exceptions')!.value as { code: string; label: string }[])
      .find((o) => o.code === exception)!;
    expect(r.reasons.join()).toContain(option.label);
    expect(r.bankChecks.join()).toContain('서류');
  });

  it('4줄: 단기 연장 예외는 기간이 짧을 수 있다고 안내', () => {
    const r = judgeJeonse1House({ ...nonResident, exception: 'shortExtensionForMoveOut' }, rules);
    expect(r.reasons.join()).toContain('짧을 수 있어요');
    const other = judgeJeonse1House({ ...nonResident, exception: 'depositNotReturned' }, rules);
    expect(other.reasons.join()).not.toContain('짧을 수 있어요');
  });

  it('5줄: 그 밖의 1주택자 + 전셋집 수도권·규제지역 → 가능성 높음, 보증 70%', () => {
    const r = judge({ jeonseRegion: 'capital', loanAmount: 30000 });
    expect(r).toMatchObject({ level: 'high', row: 5, guaranteeAmount: 21000 });
    expect(r.reasons.join()).toContain('70%');
  });

  it('6줄: 그 밖의 1주택자 + 전셋집 그 외 지역 → 가능성 높음, 보증 80%', () => {
    const r = judge({ jeonseRegion: 'other', loanAmount: 30000 });
    expect(r).toMatchObject({ level: 'high', row: 6, guaranteeAmount: 24000 });
    expect(r.reasons.join()).toContain('80%');
  });
});

describe('3·4줄과 5·6줄의 경계', () => {
  it('부부 중 한 명이라도 살아 본 적 있으면 비거주 제한이 아니다 (5줄)', () => {
    expect(judgeJeonse1House({ ...nonResident, everLived: true }, rules)).toMatchObject({ level: 'high', row: 5 });
  });

  it('세를 놓지 않았으면(직계존비속 임대 포함) 비거주 제한이 아니다 (5줄)', () => {
    expect(judgeJeonse1House({ ...nonResident, rentedOut: false }, rules)).toMatchObject({ level: 'high', row: 5 });
  });

  it('보유 주택이 수도권·규제지역 아파트가 아니면 비거주 제한이 아니다 (6줄)', () => {
    expect(judgeJeonse1House({ ...nonResident, ownedHouse: 'other', jeonseRegion: 'other' }, rules)).toMatchObject({
      level: 'high',
      row: 6,
    });
  });

  it('비거주 조건이 아니면 예외를 골라도 5·6줄 결과', () => {
    expect(judge({ exception: 'depositNotReturned' })).toMatchObject({ level: 'high', row: 5 });
  });
});

describe('보증 범위 계산', () => {
  it('보증비율은 rules.json에서 읽는다', () => {
    const changed = withRule('jeonse1house.guaranteeRatio.capital', { value: 60 });
    expect(judgeJeonse1House({ ...base, loanAmount: 30000 }, changed).guaranteeAmount).toBe(18000);
  });

  it('만원 미만은 버린다', () => {
    expect(judge({ jeonseRegion: 'capital', loanAmount: 3333 }).guaranteeAmount).toBe(2333);
    expect(judge({ jeonseRegion: 'other', loanAmount: 3333 }).guaranteeAmount).toBe(2666);
  });

  it('희망액 0원이면 보증 범위도 0원', () => {
    expect(judge({ loanAmount: 0 }).guaranteeAmount).toBe(0);
  });

  it('희망액이 음수이거나 숫자가 아니면 오류', () => {
    expect(() => judge({ loanAmount: -1 })).toThrow(RangeError);
    expect(() => judge({ loanAmount: Number.NaN })).toThrow(RangeError);
  });
});

describe('미확인 기준 표시', () => {
  it("지역 기준이 미확인이면 '기준 해석 확인 중'을 표시", () => {
    expect(judge({}).reasons.join()).toContain('기준 해석 확인 중');
  });

  it("지역 기준이 확정되면 '기준 해석 확인 중'이 사라진다", () => {
    const confirmed = withRule('jeonse1house.guaranteeRatio.regionBasis', { status: '확정' });
    expect(judgeJeonse1House(base, confirmed).reasons.join()).not.toContain('기준 해석 확인 중');
  });

  it('만기연장은 적용 여부가 미확인이면 따로 안내', () => {
    expect(judge({ loanType: 'renewal' }).reasons.join()).toContain('만기연장');
    expect(judge({ loanType: 'new' }).reasons.join()).not.toContain('만기연장');
  });

  it('보증기관 적용 범위가 미확인이면 은행 확인 목록에 넣는다', () => {
    expect(judge({}).bankChecks.join()).toContain('HUG·HF·SGI');
  });

  it('지역 기준이 보유 주택 기준으로 바뀌면 판정을 멈추고 오류를 낸다', () => {
    const changed = withRule('jeonse1house.guaranteeRatio.regionBasis', { value: 'ownedHouseLocation' });
    expect(() => judgeJeonse1House(base, changed)).toThrow('판정 함수를 고쳐야');
  });
});

describe('은행 확인 목록', () => {
  it.each([
    { houseCount: 0 as const },
    { houseCount: 2 as const },
    { ...nonResident },
    { ...nonResident, exception: 'depositNotReturned' as const },
    { jeonseRegion: 'capital' as const },
    { jeonseRegion: 'other' as const },
  ])('어떤 결과든 신용점수·연체·DSR이 들어간다 (%#)', (patch) => {
    const checks = judge(patch).bankChecks.join();
    expect(checks).toContain('신용점수');
    expect(checks).toContain('연체');
    expect(checks).toContain('DSR');
  });
});

describe('formatManwon', () => {
  it('만원 단위 금액을 읽기 쉽게 바꾼다', () => {
    expect(formatManwon(0)).toBe('0만원');
    expect(formatManwon(2333)).toBe('2,333만원');
    expect(formatManwon(20000)).toBe('2억원');
    expect(formatManwon(21000)).toBe('2억 1,000만원');
  });
});
