import { describe, expect, it } from 'vitest';
import { rules, type RulesData } from '../src/data/rules.ts';
import { judgeYouthBogeumjari, TENTATIVE_TAG, type YouthBogeumjariInput } from '../src/judge/youthBogeumjari.ts';

/** 표 8줄(출시되면 가능성 높음)에 해당하는 기본 입력: 만 30세 미혼, 생애최초, 3억 빌라 59㎡ */
const base: YouthBogeumjariInput = {
  age: 30,
  marital: 'single',
  minorChildren: 0,
  incomeSelf: 5000,
  incomeSpouse: 0,
  houseCount: 0,
  firstHome: true,
  price: 30000,
  houseType: 'nonApartment',
  area: 59,
  regulated: false,
};

const judge = (patch: Partial<YouthBogeumjariInput>) => judgeYouthBogeumjari({ ...base, ...patch }, rules);

/** 모든 규칙을 '확정'으로 바꾼 rules (공식 세부가 나온 상황) */
const allConfirmed: RulesData = { ...rules, rules: rules.rules.map((r) => ({ ...r, status: '확정' as const })) };

describe('청년미래보금자리론 판정 표', () => {
  it('1줄: 아파트 → 이 상품 대상 아님, 보금자리론으로 연결', () => {
    const r = judge({ houseType: 'apartment' });
    expect(r).toMatchObject({ level: 'na', row: 1 });
    expect(r.reasons.join()).toContain('보금자리론 기준');
  });

  it('2줄: 집값 4억원 초과 → 어려움', () => {
    expect(judge({ price: 40001 })).toMatchObject({ level: 'hard', row: 2 });
  });

  it('3줄: 만 40세 이상 → 어려움 (잠정)', () => {
    expect(judge({ age: 40 })).toMatchObject({ level: 'hard', row: 3 });
  });

  it('4줄: 생애최초 아님 → 어려움 (잠정)', () => {
    expect(judge({ firstHome: false })).toMatchObject({ level: 'hard', row: 4 });
  });

  it('5줄: 연소득 7천만원 초과 → 어려움 (잠정)', () => {
    expect(judge({ incomeSelf: 7001 })).toMatchObject({ level: 'hard', row: 5 });
  });

  it('6줄: 전용 85㎡ 초과 → 어려움 (잠정)', () => {
    expect(judge({ area: 85.01 })).toMatchObject({ level: 'hard', row: 6 });
  });

  it('7줄: 오피스텔 → 확인 필요 (법 개정 추진 중)', () => {
    const r = judge({ houseType: 'officetel' });
    expect(r).toMatchObject({ level: 'check', row: 7 });
    expect(r.reasons.join()).toContain('법 개정');
  });

  it('8줄: 위에 안 걸림 → 출시되면 가능성 높음 (잠정)', () => {
    const r = judge({});
    expect(r).toMatchObject({ level: 'high', row: 8 });
    expect(r.reasons.join()).toContain('출시되면');
  });
});

describe('경계값: 집값 4억원', () => {
  it('정확히 4억원은 통과, 4억 1원은 어려움', () => {
    expect(judge({ price: 40000 }).row).toBe(8);
    expect(judge({ price: 40000.0001 })).toMatchObject({ level: 'hard', row: 2 });
  });

  it('4억원 초과는 나이·소득보다 먼저 본다', () => {
    expect(judge({ price: 40001, age: 50, incomeSelf: 99999 }).row).toBe(2);
  });
});

describe('경계값: 나이 39·40세', () => {
  it('만 39세는 통과, 만 40세는 어려움', () => {
    expect(judge({ age: 39 }).row).toBe(8);
    expect(judge({ age: 40 })).toMatchObject({ level: 'hard', row: 3 });
  });
});

describe('경계값: 연소득 7,000만원', () => {
  it('미혼 본인 7,000만원은 통과, 7,001만원은 어려움', () => {
    expect(judge({ incomeSelf: 7000 }).row).toBe(8);
    expect(judge({ incomeSelf: 7001 }).row).toBe(5);
  });

  it('신혼은 한 명만 7,000만원 이하여도 통과', () => {
    expect(judge({ marital: 'newlywed', incomeSelf: 9000, incomeSpouse: 7000 }).row).toBe(8);
    expect(judge({ marital: 'newlywed', incomeSelf: 7000, incomeSpouse: 9000 }).row).toBe(8);
  });

  it('신혼은 둘 다 7,000만원을 넘어야 어려움', () => {
    const r = judge({ marital: 'newlywed', incomeSelf: 7001, incomeSpouse: 7001 });
    expect(r).toMatchObject({ level: 'hard', row: 5 });
    expect(r.reasons.join()).toContain('두 사람 모두');
  });

  it('기혼(신혼 아님)은 부부합산 7,000만원 기준', () => {
    expect(judge({ marital: 'married', incomeSelf: 4000, incomeSpouse: 3000 }).row).toBe(8);
    expect(judge({ marital: 'married', incomeSelf: 4000, incomeSpouse: 3001 }).row).toBe(5);
  });
});

describe('경계값: 전용면적 85㎡', () => {
  it('85㎡는 통과, 85㎡ 초과는 어려움', () => {
    expect(judge({ area: 85 }).row).toBe(8);
    expect(judge({ area: 85.01 }).row).toBe(6);
  });
});

describe("'(잠정 기준)' 표시", () => {
  it.each([
    ['3줄 나이', { age: 40 }],
    ['4줄 생애최초', { firstHome: false }],
    ['5줄 소득', { incomeSelf: 7001 }],
    ['6줄 면적', { area: 86 }],
    ['7줄 오피스텔', { houseType: 'officetel' as const }],
    ['8줄 통과', {}],
  ])('잠정 규칙에 걸린 %s 결과에 붙는다', (_name, patch) => {
    expect(judge(patch).reasons.join()).toContain(TENTATIVE_TAG);
  });

  it('확정 규칙(집값 4억)에 걸린 결과에는 붙지 않는다', () => {
    expect(judge({ price: 40001 }).reasons.join()).not.toContain(TENTATIVE_TAG);
  });

  it('rules.json에서 상태를 확정으로 바꾸면 사라진다', () => {
    for (const patch of [{ age: 40 }, { firstHome: false }, { incomeSelf: 7001 }, { area: 86 }, {}]) {
      const r = judgeYouthBogeumjari({ ...base, ...patch }, allConfirmed);
      expect(r.reasons.join()).not.toContain(TENTATIVE_TAG);
    }
  });

  it('공식 기준이 바뀌면 rules.json 값만 고쳐도 판정이 따라간다', () => {
    const changed: RulesData = {
      ...rules,
      rules: rules.rules.map((r) => (r.id === 'youthBogeumjari.maxAge' ? { ...r, value: 34 } : r)),
    };
    expect(judgeYouthBogeumjari({ ...base, age: 35 }, changed).row).toBe(3);
  });
});

describe('은행 확인 목록과 입력 검사', () => {
  it('어떤 결과든 신용점수·DSR과 출시 때 공식 요건 확인이 들어간다', () => {
    for (const patch of [{ houseType: 'apartment' as const }, { price: 40001 }, { age: 40 }, {}]) {
      const checks = judge(patch).bankChecks.join();
      expect(checks).toContain('신용점수');
      expect(checks).toContain('DSR');
      expect(checks).toContain('공식 대상 요건');
    }
  });

  it('음수나 숫자가 아닌 입력은 오류', () => {
    expect(() => judge({ area: -1 })).toThrow(RangeError);
    expect(() => judge({ age: Number.NaN })).toThrow(RangeError);
  });
});

describe('리뷰 수정: 신혼 소득은 소득이 있는 사람만 따짐', () => {
  it('배우자 소득이 0원이면 본인 소득만 본다 (본인 2억원 → 어려움)', () => {
    const r = judge({ marital: 'newlywed', incomeSelf: 20000, incomeSpouse: 0 });
    expect(r).toMatchObject({ level: 'hard', row: 5 });
    expect(r.reasons.join()).toContain('소득이 있는 사람');
  });

  it('본인 소득이 0원이면 배우자 소득만 본다', () => {
    expect(judge({ marital: 'newlywed', incomeSelf: 0, incomeSpouse: 7001 }).row).toBe(5);
    expect(judge({ marital: 'newlywed', incomeSelf: 0, incomeSpouse: 7000 }).row).toBe(8);
  });

  it('한 사람만 벌고 7,000만원 이하면 통과, 둘 다 0원이어도 소득 초과는 아님', () => {
    expect(judge({ marital: 'newlywed', incomeSelf: 7000, incomeSpouse: 0 }).row).toBe(8);
    expect(judge({ marital: 'newlywed', incomeSelf: 0, incomeSpouse: 0 }).row).toBe(8);
  });
});

describe('리뷰 수정: 최소 나이 만 19세 (보금자리론 기준)', () => {
  it('만 18세는 어려움, 만 19세는 통과', () => {
    const r = judge({ age: 18 });
    expect(r).toMatchObject({ level: 'hard', row: 3 });
    expect(r.reasons.join()).toContain('만 19세 이상');
    expect(r.reasons.join()).not.toContain(TENTATIVE_TAG);
    expect(judge({ age: 19 }).row).toBe(8);
  });

  it('최소 나이는 rules.json의 bogeumjari.minAge 값을 쓴다', () => {
    const changed: RulesData = {
      ...rules,
      rules: rules.rules.map((r) => (r.id === 'bogeumjari.minAge' ? { ...r, value: 20 } : r)),
    };
    expect(judgeYouthBogeumjari({ ...base, age: 19 }, changed).row).toBe(3);
  });
});
