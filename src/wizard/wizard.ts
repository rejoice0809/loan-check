import { formatManwon } from '../judge/format.ts';
import { formatNumberInput, parseNumberInput, withCommas } from './numberFormat.ts';
import {
  answerText,
  validateScreen,
  visibleAnswers,
  visibleScreens,
  type Answers,
  type ChoiceQuestion,
  type NumberQuestion,
  type Question,
  type Screen,
} from './questions.ts';

export interface WizardOptions {
  /** 마지막 화면에서 '다음'을 누르면 보이는 답변만 넘겨 받습니다. */
  onComplete: (answers: Answers, screens: Screen[]) => void;
  /** 처음 답변 (6단계에서 링크로 열 때 사용) */
  initialAnswers?: Answers;
}

export interface WizardHandle {
  /** 마지막 질문 화면으로 돌아갑니다 (답 고치기). */
  backToLast: () => void;
  /** 처음부터 다시 (답 모두 지움) */
  restart: () => void;
  answers: () => Answers;
}

let uid = 0;

/**
 * 단계형 질문 화면을 root 안에 그립니다.
 * 답변은 이 함수 안의 변수에만 있고, 저장소(localStorage 등)나 서버로 보내지 않습니다.
 */
export function mountWizard(root: HTMLElement, allScreens: Screen[], options: WizardOptions): WizardHandle {
  const prefix = `wz${++uid}`;
  let answers: Answers = { ...(options.initialAnswers ?? {}) };
  let index = 0;
  let error: { questionId: string; message: string } | null = null;
  let moveFocus = false;

  root.classList.add('wizard');

  function render(): void {
    const screens = visibleScreens(allScreens, answers);
    index = Math.min(index, screens.length - 1);
    const screen = screens[index];
    root.replaceChildren();

    // 진행 막대
    const progress = el('div', 'wizard-progress');
    const label = el('p', 'wizard-step', `${index + 1} / ${screens.length}`);
    const bar = el('div', 'wizard-bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', '질문 진행');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(screens.length));
    bar.setAttribute('aria-valuenow', String(index + 1));
    const fill = el('div', 'wizard-bar-fill');
    fill.style.width = `${((index + 1) / screens.length) * 100}%`;
    bar.append(fill);
    progress.append(label, bar);

    // 질문들
    const form = el('form', 'wizard-screen');
    form.noValidate = true;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      next();
    });
    for (const question of screen.questions) {
      form.append(question.kind === 'choice' ? choiceField(question) : numberField(question));
    }

    // 이전·다음
    const nav = el('div', 'wizard-nav');
    const prev = button('이전', 'btn btn-secondary');
    prev.disabled = index === 0;
    prev.addEventListener('click', () => {
      error = null;
      index = Math.max(0, index - 1);
      moveFocus = true;
      render();
    });
    const nextBtn = button(index === screens.length - 1 ? '결과 보기' : '다음', 'btn btn-primary');
    nextBtn.type = 'submit';
    nav.append(prev, nextBtn);
    form.append(nav);

    root.append(progress, form);

    if (moveFocus) {
      moveFocus = false;
      const target =
        (error && root.querySelector<HTMLElement>(`[data-question="${error.questionId}"] input, [data-question="${error.questionId}"] button`)) ||
        root.querySelector<HTMLElement>('.wizard-question legend, .wizard-question label');
      target?.focus();
    }
  }

  function next(): void {
    const screens = visibleScreens(allScreens, answers);
    const problem = validateScreen(screens[index], answers);
    if (problem) {
      error = problem;
      moveFocus = true;
      render();
      return;
    }
    error = null;
    if (index === screens.length - 1) {
      options.onComplete(visibleAnswers(allScreens, answers), allScreens);
      return;
    }
    index += 1;
    moveFocus = true;
    render();
  }

  function questionBox(question: Question, tag: 'fieldset' | 'div'): HTMLElement {
    const box = el(tag, 'wizard-question');
    box.dataset.question = question.id;
    return box;
  }

  function errorNode(question: Question): HTMLElement | null {
    if (error?.questionId !== question.id) return null;
    const p = el('p', 'wizard-error', error.message);
    p.id = `${prefix}-${question.id}-error`;
    p.setAttribute('role', 'alert');
    return p;
  }

  function choiceField(question: ChoiceQuestion): HTMLElement {
    const box = questionBox(question, 'fieldset');
    const legend = el('legend', 'wizard-label', question.label);
    legend.tabIndex = -1;
    box.append(legend);
    if (question.help) box.append(el('p', 'wizard-help', question.help));
    const list = el('div', 'choices');
    for (const option of question.options) {
      const b = button(option.label, 'choice');
      const selected = answers[question.id] === option.value;
      b.setAttribute('aria-pressed', String(selected));
      b.addEventListener('click', () => {
        answers = { ...answers, [question.id]: option.value };
        if (error?.questionId === question.id) error = null;
        render();
        root.querySelector<HTMLElement>(`[data-question="${question.id}"] .choice[aria-pressed="true"]`)?.focus();
      });
      list.append(b);
    }
    box.append(list);
    const err = errorNode(question);
    if (err) box.append(err);
    return box;
  }

  function numberField(question: NumberQuestion): HTMLElement {
    const box = questionBox(question, 'div');
    const id = `${prefix}-${question.id}`;
    const label = el('label', 'wizard-label', question.label);
    label.htmlFor = id;
    label.tabIndex = -1;
    box.append(label);
    if (question.help) {
      const help = el('p', 'wizard-help', question.help);
      help.id = `${id}-help`;
      box.append(help);
    }

    const row = el('div', 'number-row');
    const input = document.createElement('input');
    input.id = id;
    input.type = 'text';
    input.inputMode = question.decimal ? 'decimal' : 'numeric';
    input.autocomplete = 'off';
    input.className = 'number-input';
    if (question.placeholder) input.placeholder = question.placeholder;
    const current = answers[question.id];
    if (typeof current === 'number') input.value = question.decimal ? String(current) : withCommas(current);
    const unit = el('span', 'number-unit', question.unit);
    row.append(input, unit);
    box.append(row);

    // 금액은 '3억원'처럼 읽기 쉬운 값을 함께 보여 줌
    const preview = question.unit === '만원' ? el('p', 'number-preview') : null;
    if (preview) {
      preview.setAttribute('aria-live', 'polite');
      preview.textContent = typeof current === 'number' ? `= ${formatManwon(current)}` : '';
      box.append(preview);
    }

    const describedBy = [question.help ? `${id}-help` : '', error?.questionId === question.id ? `${id}-error` : '']
      .filter(Boolean)
      .join(' ');
    if (describedBy) input.setAttribute('aria-describedby', describedBy);
    if (error?.questionId === question.id) input.setAttribute('aria-invalid', 'true');

    input.addEventListener('input', () => {
      const fromEnd = input.value.length - (input.selectionStart ?? input.value.length);
      input.value = formatNumberInput(input.value, question.decimal);
      const caret = Math.max(0, input.value.length - fromEnd);
      input.setSelectionRange(caret, caret);
      const value = parseNumberInput(input.value, question.decimal);
      answers = { ...answers, [question.id]: value };
      if (preview) preview.textContent = value === undefined ? '' : `= ${formatManwon(value)}`;
    });

    const err = errorNode(question);
    if (err) box.append(err);
    return box;
  }

  render();

  return {
    backToLast() {
      index = visibleScreens(allScreens, answers).length - 1;
      moveFocus = true;
      render();
    },
    restart() {
      answers = {};
      index = 0;
      error = null;
      moveFocus = true;
      render();
    },
    answers: () => ({ ...answers }),
  };
}

/** 질문 완료 뒤 답변 요약 (6단계에서 결과 카드로 바뀝니다) */
export function renderSummary(root: HTMLElement, screens: Screen[], answers: Answers, onEdit: () => void): void {
  root.replaceChildren();
  const box = el('div', 'wizard-summary');
  const title = el('h2', '', '질문을 모두 마쳤어요');
  title.tabIndex = -1;
  const list = el('dl', 'summary-list');
  for (const s of visibleScreens(screens, answers)) {
    for (const question of s.questions) {
      list.append(el('dt', '', question.label), el('dd', '', answerText(question, answers[question.id])));
    }
  }
  const edit = button('답 고치기', 'btn btn-secondary');
  edit.addEventListener('click', onEdit);
  box.append(title, list, edit);
  root.append(box);
  title.focus();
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
