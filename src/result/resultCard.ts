import { formatManwon } from '../judge/format.ts';
import type { JudgeLevel } from '../judge/types.ts';
import type { ProductKey } from '../wizard/questions.ts';
import { disclaimerText, PRE_LAUNCH_NOTE } from './disclaimer.ts';
import type { AnswerJudgement } from './judgeAnswers.ts';

export const LEVEL_LABEL: Record<JudgeLevel, string> = {
  high: '가능성 높음',
  check: '확인 필요',
  hard: '어려움',
  na: '대상 아님',
};

export interface ResultCardOptions {
  product: ProductKey;
  judgement: AnswerJudgement;
  /** rules.json 기준일 */
  asOf: string;
  onRestart: () => void;
  onEdit: () => void;
  /** 상품 규칙 중 '잠정'이 있는지 (src/content/render.ts의 productTentative) */
  productTentative: boolean;
  /** 결과 링크를 만들어 돌려줍니다. */
  getShareUrl: () => string;
}

/** 판정 결과 카드를 root 안에 그립니다. 글은 모두 textContent로 넣습니다. */
export function renderResultCard(root: HTMLElement, options: ResultCardOptions): void {
  const { product, judgement, asOf } = options;
  const { result, sources } = judgement;
  root.replaceChildren();

  const card = el('article', `result-card result-${result.level}`);
  card.setAttribute('aria-labelledby', 'result-title');

  // 단계 배지
  const head = el('div', 'result-head');
  const title = el('h2', 'result-title');
  title.id = 'result-title';
  title.tabIndex = -1;
  title.append(el('span', 'visually-hidden', '판정 결과: '), el('span', `badge badge-${result.level}`, LEVEL_LABEL[result.level]));
  // 상품에 '잠정' 규칙이 있으면 잠정 배지와 출시 전 안내 (rules.json 상태가 모두 '확정'이 되면 사라짐)
  const tentative = options.productTentative;
  if (tentative && result.level !== 'na') title.append(el('span', 'badge badge-tentative', '잠정'));
  head.append(title);
  card.append(head);

  // 보증 범위 / 예상 한도
  if (result.guaranteeAmount !== undefined) card.append(amount('보증이 덮는 금액', result.guaranteeAmount));
  if (result.estimatedLimit !== undefined) card.append(amount('예상 한도', result.estimatedLimit));

  card.append(section('이유', list(result.reasons)));
  card.append(section('은행에서 확인할 것', list(result.bankChecks)));

  if (product === 'youthBogeumjari' && result.level === 'na') {
    const link = el('a', 'btn btn-primary result-link', '보금자리론 자격 체크하기');
    link.href = '/bogeumjari/';
    card.append(link);
  }

  // 출처와 기준일
  const sourceList = el('ul', 'source-list');
  for (const s of sources) {
    const li = el('li');
    const a = el('a', '', s.title);
    a.href = s.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    li.append(a);
    if (s.asOf) li.append(` (${s.asOf})`);
    sourceList.append(li);
  }
  card.append(section('출처', sourceList));
  const asOfLine = el('p', 'result-asof');
  asOfLine.append('기준일 ', el('time', '', asOf));
  asOfLine.querySelector('time')!.dateTime = asOf;
  card.append(asOfLine);

  // 면책 문구 (결과 카드 바로 아래)
  const disclaimer = el('div', 'result-disclaimer');
  disclaimer.append(el('p', '', disclaimerText(asOf)));
  if (tentative) disclaimer.append(el('p', '', PRE_LAUNCH_NOTE));

  // 버튼
  const actions = el('div', 'result-actions');
  const copy = button('결과 링크 복사', 'btn btn-primary');
  const restart = button('다시 하기', 'btn btn-secondary');
  const edit = button('답 고치기', 'btn btn-secondary');
  const status = el('p', 'copy-status');
  status.setAttribute('role', 'status');
  copy.addEventListener('click', () => void copyLink(options.getShareUrl(), status, actions));
  restart.addEventListener('click', options.onRestart);
  edit.addEventListener('click', options.onEdit);
  actions.append(copy, edit, restart);

  root.append(card, disclaimer, actions, status);
  title.focus();
}

async function copyLink(url: string, status: HTMLElement, actions: HTMLElement): Promise<void> {
  try {
    if (!navigator.clipboard) throw new Error('no clipboard');
    await navigator.clipboard.writeText(url);
    status.textContent = '결과 링크를 복사했어요. 링크에는 입력한 답이 들어 있어요.';
  } catch {
    // 복사가 막힌 브라우저: 링크를 보여 주고 직접 복사하게 함
    let field = actions.parentElement?.querySelector<HTMLInputElement>('.copy-fallback');
    if (!field) {
      field = document.createElement('input');
      field.className = 'copy-fallback';
      field.readOnly = true;
      field.setAttribute('aria-label', '결과 링크');
      status.after(field);
    }
    field.value = url;
    field.select();
    status.textContent = '자동 복사가 안 돼요. 아래 링크를 길게 눌러 복사해 주세요.';
  }
}

function amount(label: string, manwon: number): HTMLElement {
  const box = el('p', 'result-amount');
  box.append(el('span', 'result-amount-label', label), el('strong', 'result-amount-value', formatManwon(manwon)));
  return box;
}

function section(heading: string, body: HTMLElement): HTMLElement {
  const s = el('section', 'result-section');
  s.append(el('h3', '', heading), body);
  return s;
}

function list(items: string[]): HTMLElement {
  const ul = el('ul');
  for (const item of items) ul.append(el('li', '', item));
  return ul;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text: string, className: string): HTMLButtonElement {
  const b = el('button', className, text);
  b.type = 'button';
  return b;
}
