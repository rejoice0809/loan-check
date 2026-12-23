import { describe, expect, it } from 'vitest';
import { rules } from '../src/data/rules.ts';
import { bogeumjariIncomeLimit, judgeBogeumjari, type BogeumjariInput } from '../src/judge/bogeumjari.ts';

/** 표 6줄(가능성 높음)에 해당하는 기본 입력: 미혼 무주택, 5억 아파트, 비규제, 생애최초 아님 */
const base: BogeumjariInput = {
  age: 30,
  marital: 'single',
  minorChildren: 0,
  incomeSelf: 5000,
  incomeSpouse: 0,
  houseCount: 0,
  firstHome: false,
  price: 50000,
  houseType: 'apartment',
  area: 84,
  regulated: false,
};

const judge = (patch: Partial<BogeumjariInput>) => judgeBogeumjari({ ...base, ...patch }, rules);

describe('보금자리론 판정 표', () => {
  it('1줄: 만 19세 미만 → 어려움', () => {
    expect(judge({ age: 18 })).toMatchObject({ level: 'hard', row: 1 });
  });

  it('2줄: 집값 6억원 초과 → 어려움', () => {
    expect(judge({ price: 60001 })).toMatchObject({ level: 'hard', row: 2 });
  });

  it('3줄: 사려는 집 빼고 2채 이상 → 어려움', () => {
    expect(judge({ houseCount: 2 })).toMatchObject({ level: 'hard', row: 3 });
  });

  it('4줄: 연소득이 가구 유형 기준 초과 → 어려움', () => {
    expect(judge({ incomeSelf: 7001 })).toMatchObject({ level: 'hard', row: 4 });
  });

  it('5줄: 사려는 집 빼고 1주택 → 확인 필요 (처분 조건)', () => {
    const r = judge({ houseCount: 1 });
    expect(r).toMatchObject({ level: 'check', row: 5 });
    expect(r.bankChecks.join()).toContain('처분 조건');
    expect(r.estimatedLimit).toBeDefined();
  });

  it('6줄: 위에 안 걸림 → 가능성 높음', () => {
    expect(judge({})).toMatchObject({ level: 'high', row: 6 });
  });
});

describe('경계값: 나이', () => {
  it('만 18세는 어려움, 만 19세는 통과', () => {
    expect(judge({ age: 18 }).level).toBe('hard');
    expect(judge({ age: 19 }).level).toBe('high');
  });
});

describe('경계값: 집값 6억원', () => {
  it('정확히 6억원은 통과', () => {
    expect(judge({ price: 60000 })).toMatchObject({ level: 'high', row: 6 });
  });

  it('6억원보다 1원만 많아도 어려움 (60000.0001만원 = 6억 1원)', () => {
    expect(judge({ price: 60000.0001 })).toMatchObject({ level: 'hard', row: 2 });
  });

  it('집값 판정은 주택 수·소득보다 먼저 본다', () => {
    expect(judge({ price: 60000.0001, houseCount: 2, incomeSelf: 99999 })).toMatchObject({ row: 2 });
  });
});

describe('경계값: 연소득', () => {
  it('미혼 본인 7,000만원은 통과, 7,001만원은 어려움', () => {
    expect(judge({ incomeSelf: 7000 }).level).toBe('high');
    expect(judge({ incomeSelf: 7001 })).toMatchObject({ level: 'hard', row: 4 });
  });

  it('미혼은 배우자 소득을 보지 않는다', () => {
    expect(judge({ incomeSelf: 7000, incomeSpouse: 5000 }).level).toBe('high');
  });

  it('기혼(신혼 아님)은 부부합산 7,000만원 기준', () => {
    expect(judge({ marital: 'married', incomeSelf: 4000, incomeSpouse: 3000 }).level).toBe('high');
    expect(judge({ marital: 'married', incomeSelf: 4000, incomeSpouse: 3001 })).toMatchObject({ level: 'hard', row: 4 });
  });

  it('신혼은 부부합산 8,500만원 기준', () => {
    expect(judge({ marital: 'newlywed', incomeSelf: 7100, incomeSpouse: 1400 }).level).toBe('high');
    expect(judge({ marital: 'newlywed', incomeSelf: 7100, incomeSpouse: 1401 })).toMatchObject({ level: 'hard', row: 4 });
  });

  it('신혼은 본인 연소득이 7,000만원 이하면 부부합산이 8,500만원을 넘어도 통과', () => {
    const pass = judge({ marital: 'newlywed', incomeSelf: 7000, incomeSpouse: 9000 });
    expect(pass.level).toBe('high');
    expect(pass.reasons.join()).toContain('신청인(채무자)인 본인 연소득');
    expect(judge({ marital: 'newlywed', incomeSelf: 7001, incomeSpouse: 9000 })).toMatchObject({ level: 'hard', row: 4 });
  });

  it('미성년 자녀 1명은 9,000만원, 2명 이상은 1억원 기준', () => {
    expect(judge({ marital: 'married', minorChildren: 1, incomeSelf: 9000 }).level).toBe('high');
    expect(judge({ marital: 'married', minorChildren: 1, incomeSelf: 9001 }).level).toBe('hard');
    expect(judge({ marital: 'married', minorChildren: 2, incomeSelf: 10000 }).level).toBe('high');
    expect(judge({ marital: 'married', minorChildren: 2, incomeSelf: 10001 }).level).toBe('hard');
  });

  it('여러 기준에 해당하면 가장 높은 소득 상한을 쓴다', () => {
    expect(bogeumjariIncomeLimit({ ...base, marital: 'newlywed', minorChildren: 2 }, rules)).toBe(10000);
    expect(bogeumjariIncomeLimit({ ...base, marital: 'newlywed', minorChildren: 0 }, rules)).toBe(8500);
  });
});

describe('예상 한도 = min(최대한도, 집값 × LTV)', () => {
  it('아파트 LTV 70%: 5억 × 70% = 3.5억 (최대한도 3.6억보다 작음)', () => {
    expect(judge({ price: 50000 }).estimatedLimit).toBe(35000);
  });

  it('최대한도 3.6억이 더 작으면 최대한도', () => {
    expect(judge({ price: 60000 }).estimatedLimit).toBe(36000);
  });

  it('기타주택 LTV 65%', () => {
    expect(judge({ price: 40000, houseType: 'nonApartment' }).estimatedLimit).toBe(26000);
  });

  it('생애최초는 최대한도 4.2억', () => {
    expect(judge({ price: 60000, firstHome: true }).estimatedLimit).toBe(42000);
  });

  it('다자녀는 최대한도 4억', () => {
    expect(judge({ price: 60000, marital: 'married', minorChildren: 2, incomeSelf: 8000 }).estimatedLimit).toBe(40000);
  });

  it('규제지역이면 LTV 10%p 차감 (생애최초·실수요자 아님)', () => {
    // 1주택자라 실수요자가 아님: 5억 × 60% = 3억
    const r = judge({ price: 50000, regulated: true, houseCount: 1 });
    expect(r.estimatedLimit).toBe(30000);
    expect(r.reasons.join()).toContain('10%p 차감');
  });

  it('규제지역이어도 생애최초면 차감하지 않음', () => {
    expect(judge({ price: 50000, regulated: true, houseCount: 0, firstHome: true }).estimatedLimit).toBe(35000);
  });

  it('규제지역이어도 실수요자(무주택, 6억 이하, 부부합산 7천만원 이하)면 차감하지 않음', () => {
    expect(judge({ price: 50000, regulated: true, incomeSelf: 7000 }).estimatedLimit).toBe(35000);
  });

  it('부부합산 7천만원을 넘으면 실수요자가 아니라 규제지역 차감', () => {
    const r = judge({ price: 50000, regulated: true, marital: 'newlywed', incomeSelf: 4000, incomeSpouse: 3001 });
    expect(r.estimatedLimit).toBe(30000);
  });

  it('만원 미만은 버린다', () => {
    expect(judge({ price: 33333, houseType: 'nonApartment' }).estimatedLimit).toBe(21666);
  });

  it('어려움 결과에는 예상 한도를 넣지 않는다', () => {
    expect(judge({ price: 60001 }).estimatedLimit).toBeUndefined();
  });
});

describe('은행 확인 목록과 입력 검사', () => {
  it('DTI 60%, CB점수 271점, 신용점수·DSR이 항상 들어간다', () => {
    for (const r of [judge({}), judge({ age: 18 }), judge({ houseCount: 1 })]) {
      const checks = r.bankChecks.join();
      expect(checks).toContain('DTI) 60%');
      expect(checks).toContain('271점');
      expect(checks).toContain('신용점수');
      expect(checks).toContain('DSR');
    }
  });

  it('오피스텔은 대상 주택인지 확인 목록에 넣는다', () => {
    expect(judge({ houseType: 'officetel' }).bankChecks.join()).toContain('오피스텔');
  });

  it('음수나 숫자가 아닌 입력은 오류', () => {
    expect(() => judge({ price: -1 })).toThrow(RangeError);
    expect(() => judge({ incomeSelf: Number.NaN })).toThrow(RangeError);
  });
});

describe('리뷰 수정: 예상 한도 문장', () => {
  it("금액 뒤 조사는 '과' (만원과, 억원과)", () => {
    const text = judge({}).reasons.join(' ');
    expect(text).toMatch(/최대한도 [^×]+원과 집값/);
    expect(text).not.toContain('원와');
  });
});

describe('신혼 소득 특례: 부부 중 1인(채무자) 7,000만원 (HF 원문)', () => {
  it('본인 소득이 넘고 배우자가 7,000만원 이하면 판정은 그대로(어려움), 배우자 신청을 안내', () => {
    const r = judge({ marital: 'newlywed', incomeSelf: 9000, incomeSpouse: 3000 });
    expect(r).toMatchObject({ level: 'hard', row: 4 });
    expect(r.reasons.join()).toContain('배우자가 신청인(채무자)으로 신청하면');
    expect(r.bankChecks[0]).toContain('배우자를 신청인(채무자)으로');
  });

  it('배우자도 7,000만원을 넘으면 안내하지 않는다', () => {
    const r = judge({ marital: 'newlywed', incomeSelf: 9000, incomeSpouse: 7001 });
    expect(r.row).toBe(4);
    expect(r.reasons.join()).not.toContain('배우자가 신청인');
  });

  it('신혼이 아니면 안내하지 않는다', () => {
    const r = judge({ marital: 'married', incomeSelf: 9000, incomeSpouse: 3000 });
    expect(r.row).toBe(4);
    expect(r.reasons.join()).not.toContain('배우자가 신청인');
  });
});
