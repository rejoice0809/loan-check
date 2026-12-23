// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rules } from '../src/data/rules.ts';
import { screensFor, type Answers, type ProductKey } from '../src/wizard/questions.ts';
import { mountWizard } from '../src/wizard/wizard.ts';

let root: HTMLElement;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  root.remove();
});

const step = () => root.querySelector('.wizard-step')?.textContent;
const nextButton = () => root.querySelector<HTMLButtonElement>('.btn-primary')!;
const prevButton = () => root.querySelector<HTMLButtonElement>('.btn-secondary')!;

function choose(questionId: string, label: string) {
  const buttons = root.querySelectorAll<HTMLButtonElement>(`[data-question="${questionId}"] .choice`);
  const b = [...buttons].find((x) => x.textContent === label);
  if (!b) throw new Error(`${questionId}: '${label}' 버튼이 없어요`);
  b.click();
}

function type(questionId: string, text: string) {
  const input = root.querySelector<HTMLInputElement>(`[data-question="${questionId}"] input`)!;
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return input;
}

function mount(product: ProductKey) {
  const onComplete = vi.fn<(answers: Answers) => void>();
  const handle = mountWizard(root, screensFor(product, rules), { onComplete: (answers) => onComplete(answers) });
  return { onComplete, handle };
}

describe('질문 화면을 끝까지 넘길 수 있다', () => {
  it('1주택자 전세대출 (그 외 1주택자 경로)', () => {
    const { onComplete } = mount('jeonse1house');
    expect(step()).toBe('1 / 1');
    choose('houseCount', '1채');
    expect(step()).toBe('1 / 4');
    nextButton().click();
    choose('ownedHouse', '그 외');
    nextButton().click();
    choose('loanType', '신규 대출');
    nextButton().click();
    choose('jeonseRegion', '수도권·규제지역');
    type('loanAmount', '30000');
    expect(nextButton().textContent).toBe('결과 보기');
    nextButton().click();
    expect(onComplete).toHaveBeenCalledWith({
      houseCount: '1',
      ownedHouse: 'other',
      loanType: 'new',
      jeonseRegion: 'capital',
      loanAmount: 30000,
    });
  });

  it('1주택자 전세대출 (비거주 경로)', () => {
    const { onComplete } = mount('jeonse1house');
    choose('houseCount', '1채');
    nextButton().click();
    choose('ownedHouse', '수도권·규제지역 아파트');
    nextButton().click();
    choose('rentedOut', '예');
    nextButton().click();
    choose('everLived', '아니오');
    nextButton().click();
    choose('exception', '해당 없음');
    nextButton().click();
    choose('loanType', '만기연장');
    expect(step()).toBe('6 / 6');
    nextButton().click();
    expect(onComplete).toHaveBeenCalledOnce();
    expect(onComplete.mock.calls[0][0]).toMatchObject({ exception: 'none', loanType: 'renewal' });
  });

  it('보금자리론', () => {
    const { onComplete } = mount('bogeumjari');
    type('age', '31');
    nextButton().click();
    choose('marital', '신혼 (혼인신고 7년 이내·결혼 예정)');
    choose('minorChildren', '없음');
    nextButton().click();
    type('incomeSelf', '5000');
    type('incomeSpouse', '3000');
    nextButton().click();
    choose('houseCount', '없음');
    nextButton().click();
    choose('firstHome', '예, 처음 사요');
    nextButton().click();
    type('price', '45000');
    choose('houseType', '아파트');
    nextButton().click();
    choose('regulated', '아니오');
    nextButton().click();
    expect(onComplete).toHaveBeenCalledWith({
      age: 31,
      marital: 'newlywed',
      minorChildren: '0',
      incomeSelf: 5000,
      incomeSpouse: 3000,
      houseCount: '0',
      firstHome: 'yes',
      price: 45000,
      houseType: 'apartment',
      regulated: 'no',
    });
  });

  it('청년미래보금자리론 (아파트면 바로 끝)', () => {
    const { onComplete } = mount('youthBogeumjari');
    choose('houseType', '아파트');
    expect(step()).toBe('1 / 1');
    nextButton().click();
    expect(onComplete).toHaveBeenCalledWith({ houseType: 'apartment' });
  });

  it('청년미래보금자리론 (아파트 외 주택)', () => {
    const { onComplete } = mount('youthBogeumjari');
    choose('houseType', '아파트 외 주택 (빌라·다세대·단독 등)');
    nextButton().click();
    type('price', '28000');
    type('area', '59.9');
    nextButton().click();
    type('age', '29');
    nextButton().click();
    choose('marital', '미혼');
    nextButton().click();
    type('incomeSelf', '4500');
    nextButton().click();
    choose('houseCount', '없음');
    nextButton().click();
    choose('firstHome', '예, 처음 사요');
    nextButton().click();
    expect(onComplete).toHaveBeenCalledWith({
      houseType: 'nonApartment',
      price: 28000,
      area: 59.9,
      age: 29,
      marital: 'single',
      incomeSelf: 4500,
      houseCount: '0',
      firstHome: 'yes',
    });
  });
});

describe('화면 동작', () => {
  it('답하지 않고 다음을 누르면 안내가 나오고 넘어가지 않는다', () => {
    mount('bogeumjari');
    nextButton().click();
    expect(step()).toBe('1 / 6');
    expect(root.querySelector('[role="alert"]')?.textContent).toBe('숫자를 적어 주세요.');
    expect(root.querySelector('input')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('범위를 벗어난 숫자도 막는다', () => {
    mount('bogeumjari');
    type('age', '150');
    nextButton().click();
    expect(step()).toBe('1 / 6');
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('0~120세');
  });

  it('금액은 입력하면서 천 단위 쉼표와 억 단위가 보인다', () => {
    mount('bogeumjari');
    type('age', '30');
    nextButton().click();
    choose('marital', '미혼');
    choose('minorChildren', '없음');
    nextButton().click();
    const input = type('incomeSelf', '12345');
    expect(input.value).toBe('12,345');
    expect(root.querySelector('.number-preview')?.textContent).toBe('= 1억 2,345만원');
  });

  it('이전 버튼으로 돌아가면 답이 남아 있다', () => {
    mount('bogeumjari');
    expect(prevButton().disabled).toBe(true);
    type('age', '30');
    nextButton().click();
    prevButton().click();
    expect(step()).toBe('1 / 6');
    expect(root.querySelector('input')?.value).toBe('30');
  });

  it('선택한 버튼은 aria-pressed로 표시된다', () => {
    mount('jeonse1house');
    choose('houseCount', '2채 이상');
    const pressed = root.querySelectorAll('.choice[aria-pressed="true"]');
    expect(pressed).toHaveLength(1);
    expect(pressed[0].textContent).toBe('2채 이상');
  });

  it('backToLast는 마지막 질문 화면으로 돌아가고 답을 유지한다', () => {
    const screens = screensFor('youthBogeumjari', rules);
    const handle = mountWizard(root, screens, { onComplete: () => root.replaceChildren() });
    choose('houseType', '아파트');
    nextButton().click();
    expect(root.querySelector('[data-question]')).toBeNull();
    handle.backToLast();
    expect(root.querySelector('[data-question="houseType"] .choice[aria-pressed="true"]')?.textContent).toBe('아파트');
  });

  it('restart는 답을 모두 지우고 처음으로', () => {
    const { handle } = mount('jeonse1house');
    choose('houseCount', '1채');
    nextButton().click();
    handle.restart();
    expect(step()).toBe('1 / 1');
    expect(root.querySelectorAll('.choice[aria-pressed="true"]')).toHaveLength(0);
    expect(handle.answers()).toEqual({});
  });

  it('처음 답변(initialAnswers)으로 시작할 수 있다', () => {
    mountWizard(root, screensFor('bogeumjari', rules), { onComplete: () => {}, initialAnswers: { age: 33 } });
    expect(root.querySelector<HTMLInputElement>('[data-question="age"] input')?.value).toBe('33');
  });

  it('답변을 브라우저 저장소에 쓰지 않는다', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { onComplete } = mount('youthBogeumjari');
    choose('houseType', '아파트');
    nextButton().click();
    expect(onComplete).toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
    setItem.mockRestore();
  });
});
