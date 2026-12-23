import { describe, expect, it } from 'vitest';
import { rules } from '../src/data/rules.ts';
import { judgeBogeumjari } from '../src/judge/bogeumjari.ts';
import { judgeJeonse1House } from '../src/judge/jeonse1house.ts';
import { judgeYouthBogeumjari } from '../src/judge/youthBogeumjari.ts';
import {
  capitalOrRegulatedHelp,
  regulatedHelp,
  answerText,
  screensFor,
  toJeonse1HouseInput,
  toPurchaseInput,
  validateScreen,
  visibleAnswers,
  visibleScreens,
  type Answers,
  type ProductKey,
} from '../src/wizard/questions.ts';

const ids = (product: ProductKey, answers: Answers) =>
  visibleScreens(screensFor(product, rules), answers).flatMap((s) => s.questions.map((q) => q.id));

/** 보이는 질문에만 답이 있고, 모든 화면이 올바르게 채워졌는지 */
function expectComplete(product: ProductKey, answers: Answers) {
  const screens = screensFor(product, rules);
  for (const s of visibleScreens(screens, answers)) expect(validateScreen(s, answers)).toBeNull();
  return visibleAnswers(screens, answers);
}

describe('모든 상품 공통', () => {
  it.each(['jeonse1house', 'bogeumjari', 'youthBogeumjari'] as const)('%s: 한 화면에 질문은 1~2개', (product) => {
    for (const s of screensFor(product, rules)) {
      expect(s.questions.length).toBeGreaterThanOrEqual(1);
      expect(s.questions.length).toBeLessThanOrEqual(2);
    }
  });
});

describe('1주택자 전세대출 질문 흐름', () => {
  const judge = (a: Answers) => judgeJeonse1House(toJeonse1HouseInput(expectComplete('jeonse1house', a)), rules);

  it('무주택·다주택이면 주택 수만 묻는다', () => {
    expect(ids('jeonse1house', { houseCount: '0' })).toEqual(['houseCount']);
    expect(ids('jeonse1house', { houseCount: '2' })).toEqual(['houseCount']);
  });

  it('표 1줄: 무주택 → 대상 아님', () => {
    expect(judge({ houseCount: '0' }).row).toBe(1);
  });

  it('표 2줄: 2채 이상 → 어려움', () => {
    expect(judge({ houseCount: '2' }).row).toBe(2);
  });

  const nonResident: Answers = { houseCount: '1', ownedHouse: 'capitalApartment', rentedOut: 'yes', everLived: 'no' };

  it('비거주 1주택자는 예외를 묻고, 전셋집 지역·희망액은 묻지 않는다', () => {
    expect(ids('jeonse1house', nonResident)).toEqual([
      'houseCount',
      'ownedHouse',
      'rentedOut',
      'everLived',
      'exception',
      'loanType',
    ]);
  });

  it('표 3줄: 비거주 + 예외 없음 → 어려움', () => {
    expect(judge({ ...nonResident, exception: 'none', loanType: 'new' }).row).toBe(3);
  });

  it('표 4줄: 비거주 + 예외 → 확인 필요', () => {
    expect(judge({ ...nonResident, exception: 'depositNotReturned', loanType: 'renewal' }).row).toBe(4);
  });

  it('예외 선택지는 입력 항목 표의 4가지 + 해당 없음', () => {
    const screen = visibleScreens(screensFor('jeonse1house', rules), nonResident).find((s) => s.questions[0].id === 'exception')!;
    const q = screen.questions[0];
    expect(q.kind === 'choice' && q.options.map((o) => o.value)).toEqual([
      'legalResidenceDuty',
      'existingLeaseSuccession',
      'depositNotReturned',
      'shortExtensionForMoveOut',
      'none',
    ]);
  });

  it('그 외 1주택자는 세·거주 여부를 묻지 않고 전셋집 지역·희망액을 한 화면에서 묻는다', () => {
    const answers = { houseCount: '1', ownedHouse: 'other' };
    expect(ids('jeonse1house', answers)).toEqual(['houseCount', 'ownedHouse', 'loanType', 'jeonseRegion', 'loanAmount']);
    const last = visibleScreens(screensFor('jeonse1house', rules), answers).at(-1)!;
    expect(last.questions.map((q) => q.id)).toEqual(['jeonseRegion', 'loanAmount']);
  });

  it('표 5줄: 그 외 1주택자 + 수도권 전셋집 → 보증 70%', () => {
    const r = judge({ houseCount: '1', ownedHouse: 'other', loanType: 'new', jeonseRegion: 'capital', loanAmount: 30000 });
    expect(r).toMatchObject({ row: 5, guaranteeAmount: 21000 });
  });

  it('표 6줄: 세를 놓지 않은 수도권 아파트 1주택자 + 그 외 지역 전셋집 → 보증 80%', () => {
    const r = judge({
      houseCount: '1',
      ownedHouse: 'capitalApartment',
      rentedOut: 'no',
      loanType: 'new',
      jeonseRegion: 'other',
      loanAmount: 30000,
    });
    expect(r).toMatchObject({ row: 6, guaranteeAmount: 24000 });
  });

  it('앞 답을 바꿔 숨겨진 질문의 답은 판정에 쓰지 않는다', () => {
    // 비거주 경로로 답했다가 '그 외'로 바꾼 경우
    const answers: Answers = { ...nonResident, exception: 'none', ownedHouse: 'other', loanType: 'new', jeonseRegion: 'capital', loanAmount: 10000 };
    const kept = visibleAnswers(screensFor('jeonse1house', rules), answers);
    expect(kept).not.toHaveProperty('rentedOut');
    expect(kept).not.toHaveProperty('exception');
    expect(judge(answers).row).toBe(5);
  });
});

describe('보금자리론 질문 흐름', () => {
  const complete: Answers = {
    age: 30,
    marital: 'single',
    minorChildren: '0',
    incomeSelf: 5000,
    houseCount: '0',
    firstHome: 'no',
    price: 50000,
    houseType: 'apartment',
    regulated: 'no',
  };

  it('미혼·무주택이면 배우자 소득을 묻지 않고 생애최초를 묻는다', () => {
    expect(ids('bogeumjari', complete)).toEqual([
      'age',
      'marital',
      'minorChildren',
      'incomeSelf',
      'houseCount',
      'firstHome',
      'price',
      'houseType',
      'regulated',
    ]);
  });

  it('기혼이면 배우자 소득을 묻는다', () => {
    expect(ids('bogeumjari', { ...complete, marital: 'married' })).toContain('incomeSpouse');
  });

  it('주택이 있으면 생애최초를 묻지 않고 생애최초 아님으로 본다', () => {
    const answers = { ...complete, houseCount: '1', firstHome: 'yes' };
    expect(ids('bogeumjari', answers)).not.toContain('firstHome');
    expect(toPurchaseInput(visibleAnswers(screensFor('bogeumjari', rules), answers)).firstHome).toBe(false);
  });

  it('전용면적은 보금자리론 판정에 쓰지 않아 묻지 않는다', () => {
    expect(ids('bogeumjari', complete)).not.toContain('area');
  });

  it('답변을 판정 함수에 넣으면 결과가 나온다', () => {
    const r = judgeBogeumjari(toPurchaseInput(expectComplete('bogeumjari', complete)), rules);
    expect(r).toMatchObject({ level: 'high', row: 6, estimatedLimit: 35000 });
  });

  it('미혼은 이전에 적은 배우자 소득을 무시한다', () => {
    expect(toPurchaseInput({ ...complete, incomeSpouse: 9000 }).incomeSpouse).toBe(0);
  });
});

describe('청년미래보금자리론 질문 흐름', () => {
  it('집 유형을 먼저 묻고, 아파트면 더 묻지 않는다', () => {
    expect(ids('youthBogeumjari', {})[0]).toBe('houseType');
    expect(ids('youthBogeumjari', { houseType: 'apartment' })).toEqual(['houseType']);
    const r = judgeYouthBogeumjari(toPurchaseInput(expectComplete('youthBogeumjari', { houseType: 'apartment' })), rules);
    expect(r).toMatchObject({ level: 'na', row: 1 });
  });

  it('아파트 외 주택이면 집값·면적부터 생애최초까지 묻는다', () => {
    const answers: Answers = {
      houseType: 'nonApartment',
      price: 30000,
      area: 59.5,
      age: 30,
      marital: 'newlywed',
      incomeSelf: 8000,
      incomeSpouse: 3000,
      houseCount: '0',
      firstHome: 'yes',
    };
    expect(ids('youthBogeumjari', answers)).toEqual([
      'houseType',
      'price',
      'area',
      'age',
      'marital',
      'incomeSelf',
      'incomeSpouse',
      'houseCount',
      'firstHome',
    ]);
    const r = judgeYouthBogeumjari(toPurchaseInput(expectComplete('youthBogeumjari', answers)), rules);
    expect(r).toMatchObject({ level: 'high', row: 8 });
  });

  it('규제지역·자녀 수는 청년미래 판정에 쓰지 않아 묻지 않는다', () => {
    const all = ids('youthBogeumjari', { houseType: 'nonApartment', marital: 'married', houseCount: '0' });
    expect(all).not.toContain('regulated');
    expect(all).not.toContain('minorChildren');
  });
});

describe('입력 검사', () => {
  const screens = screensFor('bogeumjari', rules);

  it('선택하지 않으면 안내', () => {
    const screen = visibleScreens(screens, {})[1];
    expect(validateScreen(screen, {})).toMatchObject({ questionId: 'marital', message: '하나를 골라 주세요.' });
  });

  it('숫자가 비었거나 범위를 벗어나면 안내', () => {
    const ageScreen = visibleScreens(screens, {})[0];
    expect(validateScreen(ageScreen, {})?.questionId).toBe('age');
    expect(validateScreen(ageScreen, { age: 121 })?.message).toContain('0~120세');
    expect(validateScreen(ageScreen, { age: 30 })).toBeNull();
  });

  it('소득 0원은 올바른 답', () => {
    const incomeScreen = visibleScreens(screens, { marital: 'married' })[2];
    expect(validateScreen(incomeScreen, { incomeSelf: 0, incomeSpouse: 0 })).toBeNull();
  });
});

describe('답변 글', () => {
  it('금액은 쉼표와 억 단위를 함께 보여 준다', () => {
    const price = visibleScreens(screensFor('bogeumjari', rules), {}).flatMap((s) => s.questions).find((q) => q.id === 'price')!;
    expect(answerText(price, 30000)).toBe('30,000만원 (3억원)');
  });
});

describe('규제지역 안내', () => {
  it('보금자리론 규제지역 질문에 목록과 기준일을 보여 준다', () => {
    const help = regulatedHelp(rules);
    expect(help).toContain('2026-12-18 기준');
    expect(help).toContain('서울 전역(25개 자치구)');
    expect(help).toContain('경기 하남시');
    expect(help).not.toContain('확인 중');
  });

  it("전세 '수도권·규제지역' 질문은 수도권 설명과 목록을 함께 보여 준다", () => {
    const help = capitalOrRegulatedHelp(rules);
    expect(help).toContain('수도권은 서울·인천·경기 전체예요.');
    expect(help).toContain('모두 수도권 안에 있어요');
  });

  it('목록이 비면 확인 중 안내로 돌아간다', () => {
    const empty = { ...rules, regulatedAreas: [] };
    expect(regulatedHelp(empty)).toContain('확인 중');
    expect(capitalOrRegulatedHelp(empty)).toContain('확인 중');
  });
});
