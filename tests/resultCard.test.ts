// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { productTentative } from '../src/content/render.ts';
import { rules } from '../src/data/rules.ts';
import { disclaimerText, PRE_LAUNCH_NOTE } from '../src/result/disclaimer.ts';
import { judgeAnswers } from '../src/result/judgeAnswers.ts';
import { renderResultCard, type ResultCardOptions } from '../src/result/resultCard.ts';
import type { Answers, ProductKey } from '../src/wizard/questions.ts';

let root: HTMLElement;
beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  root.remove();
  vi.unstubAllGlobals();
});

function render(product: ProductKey, answers: Answers, patch: Partial<ResultCardOptions> = {}) {
  const options: ResultCardOptions = {
    product,
    judgement: judgeAnswers(product, answers, rules),
    asOf: rules.asOf,
    productTentative: productTentative(rules, product),
    onRestart: vi.fn(),
    onEdit: vi.fn(),
    getShareUrl: () => 'https://loan.rejoice.kr/test/?a=1',
    ...patch,
  };
  renderResultCard(root, options);
  return options;
}

const text = (sel: string) => root.querySelector(sel)?.textContent ?? '';
const texts = (sel: string) => [...root.querySelectorAll(sel)].map((n) => n.textContent);

const jeonseHigh: Answers = { houseCount: '1', ownedHouse: 'other', loanType: 'new', jeonseRegion: 'capital', loanAmount: 30000 };

describe('단계 배지', () => {
  it.each([
    ['jeonse1house', jeonseHigh, 'high', '가능성 높음'],
    ['jeonse1house', { houseCount: '1', ownedHouse: 'capitalApartment', rentedOut: 'yes', everLived: 'no', exception: 'depositNotReturned', loanType: 'new' }, 'check', '확인 필요'],
    ['jeonse1house', { houseCount: '2' }, 'hard', '어려움'],
    ['jeonse1house', { houseCount: '0' }, 'na', '대상 아님'],
  ] as [ProductKey, Answers, string, string][])('%s → %s 배지', (product, answers, level, label) => {
    render(product, answers);
    expect(root.querySelector(`.result-card.result-${level}`)).not.toBeNull();
    expect(text(`.badge-${level}`)).toBe(label);
  });

  it('청년미래 결과에는 잠정 배지가 붙는다', () => {
    render('youthBogeumjari', { houseType: 'nonApartment', price: 30000, area: 59, age: 30, marital: 'single', incomeSelf: 4000, houseCount: '0', firstHome: 'yes' });
    expect(texts('.badge')).toEqual(['가능성 높음', '잠정']);
  });
});

describe('결과 카드 내용', () => {
  it('이유와 은행에서 확인할 것 목록을 보여 준다', () => {
    const { judgement } = render('jeonse1house', jeonseHigh);
    const sections = [...root.querySelectorAll('.result-section')];
    expect(sections[0].querySelector('h3')?.textContent).toBe('이유');
    expect([...sections[0].querySelectorAll('li')].map((li) => li.textContent)).toEqual(judgement.result.reasons);
    expect(sections[1].querySelector('h3')?.textContent).toBe('은행에서 확인할 것');
    expect([...sections[1].querySelectorAll('li')].map((li) => li.textContent)).toEqual(judgement.result.bankChecks);
  });

  it('1주택자 전세는 보증 범위를 보여 준다', () => {
    render('jeonse1house', jeonseHigh);
    expect(text('.result-amount-label')).toBe('보증이 덮는 금액');
    expect(text('.result-amount-value')).toBe('2억 1,000만원');
  });

  it('보금자리론은 예상 한도를 보여 준다', () => {
    render('bogeumjari', { age: 30, marital: 'single', minorChildren: '0', incomeSelf: 5000, houseCount: '0', firstHome: 'no', price: 50000, houseType: 'apartment', regulated: 'no' });
    expect(text('.result-amount-label')).toBe('예상 한도');
    expect(text('.result-amount-value')).toBe('3억 5,000만원');
  });

  it('금액이 없는 결과에는 금액 칸이 없다', () => {
    render('jeonse1house', { houseCount: '2' });
    expect(root.querySelector('.result-amount')).toBeNull();
  });

  it('출처 링크는 새 탭으로 열리고 기준일이 붙는다', () => {
    render('bogeumjari', { age: 30, marital: 'single', minorChildren: '0', incomeSelf: 5000, houseCount: '0', firstHome: 'no', price: 50000, houseType: 'apartment', regulated: 'no' });
    const a = root.querySelector<HTMLAnchorElement>('.source-list a')!;
    expect(a.href).toBe('https://bank.hf.go.kr/IBMN01M002');
    expect(a.target).toBe('_blank');
    expect(a.rel).toBe('noopener noreferrer');
    expect(text('.source-list li')).toBe('HF 보금자리론 상품 안내 (보금자리론 → 신청 대상 탭) (2026-12-23)');
  });

  it('기준일은 rules.json 값과 같다', () => {
    render('jeonse1house', jeonseHigh);
    expect(root.querySelector('.result-asof time')?.getAttribute('datetime')).toBe(rules.asOf);
    expect(text('.result-asof')).toBe(`기준일 ${rules.asOf}`);
  });

  it('면책 문구가 카드 바로 아래에 있고 기준일이 들어 있다', () => {
    render('jeonse1house', jeonseHigh);
    const card = root.querySelector('.result-card')!;
    expect(card.nextElementSibling?.className).toBe('result-disclaimer');
    expect(texts('.result-disclaimer p')).toEqual([disclaimerText(rules.asOf)]);
    expect(disclaimerText(rules.asOf)).toContain(`기준일: ${rules.asOf}.`);
    expect(disclaimerText(rules.asOf)).toContain('중개하거나 권유하지 않아요');
  });

  it('청년미래는 출시 전 안내를 한 줄 더 붙인다', () => {
    render('youthBogeumjari', { houseType: 'apartment' });
    expect(texts('.result-disclaimer p')).toEqual([disclaimerText(rules.asOf), PRE_LAUNCH_NOTE]);
  });

  it('청년미래 아파트(대상 아님)는 보금자리론 체크로 연결한다', () => {
    render('youthBogeumjari', { houseType: 'apartment' });
    expect(root.querySelector<HTMLAnchorElement>('.result-link')?.getAttribute('href')).toBe('/bogeumjari/');
    expect(root.querySelector('.badge-tentative')).toBeNull();
  });
});

describe('버튼', () => {
  it('다시 하기, 답 고치기를 누르면 각 동작을 부른다', () => {
    const options = render('jeonse1house', jeonseHigh);
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('.result-actions button')];
    expect(buttons.map((b) => b.textContent)).toEqual(['결과 링크 복사', '답 고치기', '다시 하기']);
    buttons[1].click();
    buttons[2].click();
    expect(options.onEdit).toHaveBeenCalledOnce();
    expect(options.onRestart).toHaveBeenCalledOnce();
  });

  it('결과 링크 복사는 링크를 클립보드에 넣는다', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    render('jeonse1house', jeonseHigh);
    root.querySelector<HTMLButtonElement>('.result-actions .btn-primary')!.click();
    await vi.waitFor(() => expect(text('.copy-status')).toContain('복사했어요'));
    expect(writeText).toHaveBeenCalledWith('https://loan.rejoice.kr/test/?a=1');
  });

  it('복사가 막히면 링크를 직접 보여 준다', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
    render('jeonse1house', jeonseHigh);
    root.querySelector<HTMLButtonElement>('.result-actions .btn-primary')!.click();
    await vi.waitFor(() => expect(root.querySelector<HTMLInputElement>('.copy-fallback')?.value).toBe('https://loan.rejoice.kr/test/?a=1'));
    expect(text('.copy-status')).toContain('길게 눌러 복사');
  });
});
