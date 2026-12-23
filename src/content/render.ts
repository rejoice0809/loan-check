import { getRule, rulesOf, type ProductId, type Rule, type RuleOption, type RulesData } from '../data/rules.ts';
import { formatManwon } from '../judge/format.ts';
import { sourcesOf } from '../result/judgeAnswers.ts';

/**
 * 페이지 HTML의 자리표시를 rules.json 값으로 바꿉니다. 빌드 때 실행되므로 자바스크립트 없이도 보입니다.
 *
 *   {{asOf}}                       사이트 기준일
 *   {{v:규칙id}}                   규칙 값 (예: 6억원, 70%, 만 39세)
 *   {{s:규칙id}}                   상태 표시: 잠정 → '(잠정)', 미확인 → '(확인 중)', 확정 → 없음
 *   {{d:규칙id}}                   규칙 기준일
 *   {{options:규칙id}}             선택지형 값을 목록(<ul>)으로
 *   {{t:상품}}                     상품에 '잠정' 규칙이 하나라도 있으면 ' (잠정)', 없으면 없음 (제목용 글자)
 *   {{chip:상품}}                  상품에 '잠정' 규칙이 있으면 '잠정' 표시 칩, 없으면 없음
 *   <!-- @if-tentative:상품 -->…<!-- @end-if -->   상품에 '잠정' 규칙이 있을 때만 남기는 글
 *
 * '잠정' 표시는 모두 rules.json 상태에서 만들어서, 공식 세부가 나와 상태를 '확정'으로 바꾸면 표시가 사라집니다.
 *   <!-- @rules-table:상품 -->     상품의 기준 표
 *   <!-- @sources:상품 -->         상품 규칙의 출처 목록
 *
 * 없는 규칙 id나 알 수 없는 자리표시가 있으면 오류를 던져 빌드를 멈춥니다.
 */
export function renderContent(html: string, rules: RulesData): string {
  let out = html
    .replace(/<!-- @if-tentative:(\w+) -->([\s\S]*?)<!-- @end-if -->/g, (_, product: string, body: string) =>
      productTentative(rules, checkProduct(rules, product)) ? body : '',
    )
    .replace(/\{\{t:(\w+)\}\}/g, (_, product: string) => (productTentative(rules, checkProduct(rules, product)) ? ' (잠정)' : ''))
    .replace(/\{\{chip:(\w+)\}\}/g, (_, product: string) =>
      productTentative(rules, checkProduct(rules, product)) ? '<span class="status status-tentative">잠정</span>' : '',
    )
    .replace(/<!-- @rules-table:(\w+) -->/g, (_, product: string) => rulesTable(rules, checkProduct(rules, product)))
    .replace(/<!-- @sources:(\w+) -->/g, (_, product: string) => sourcesList(rulesOf(rules, checkProduct(rules, product))))
    .replace(/\{\{options:([\w.]+)\}\}/g, (_, id: string) => optionsList(getRule(rules, id)))
    .replace(/\{\{asOf\}\}/g, escapeHtml(rules.asOf))
    .replace(/\{\{v:([\w.]+)\}\}/g, (_, id: string) => escapeHtml(formatRuleValue(getRule(rules, id))))
    .replace(/\{\{s:([\w.]+)\}\}/g, (_, id: string) => statusMark(getRule(rules, id)))
    .replace(/\{\{d:([\w.]+)\}\}/g, (_, id: string) => escapeHtml(getRule(rules, id).asOf));
  const leftover = out.match(/\{\{[^}]*\}\}|<!-- @(rules-table|sources|if-tentative|end-if)[^>]*-->/);
  if (leftover) throw new Error(`알 수 없는 자리표시: ${leftover[0]}`);
  return out;
}

/** 상품 규칙 중 '잠정'이 하나라도 있는지 */
export function productTentative(rules: RulesData, product: ProductId): boolean {
  return rulesOf(rules, product).some((r) => r.status === '잠정');
}

function checkProduct(rules: RulesData, product: string): ProductId {
  if (!rules.rules.some((r) => r.product === product)) throw new Error(`rules.json에 상품 '${product}'가 없어요.`);
  return product as ProductId;
}

/** 규칙 값을 읽기 쉬운 글로 */
export function formatRuleValue(rule: Rule): string {
  const { value, unit } = rule;
  if (typeof value === 'number') {
    switch (unit) {
      case '만원':
        return formatManwon(value);
      case '세':
        return `만 ${value}세`;
      case null:
        return String(value);
      default:
        return `${value}${unit}`;
    }
  }
  if (typeof value === 'string') {
    const month = value.match(/^(\d{4})-(\d{2})$/);
    if (month) return `${month[1]}년 ${Number(month[2])}월`;
    const day = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (day) return `${day[1]}년 ${Number(day[2])}월 ${Number(day[3])}일`;
  }
  if (Array.isArray(value)) {
    return value.map((v) => (typeof v === 'string' ? v : v.label)).join(', ');
  }
  // 참·거짓, 코드값, 빈 값은 설명 문장으로
  return rule.description;
}

const STATUS_MARK: Record<Rule['status'], string> = { 확정: '', 잠정: '(잠정)', 미확인: '(확인 중)' };

function statusMark(rule: Rule): string {
  const mark = STATUS_MARK[rule.status];
  return mark ? `<span class="status-mark status-${statusClass(rule)}">${mark}</span>` : '';
}

function statusClass(rule: Rule): string {
  return rule.status === '확정' ? 'confirmed' : rule.status === '잠정' ? 'tentative' : 'unverified';
}

const STATUS_LABEL: Record<Rule['status'], string> = { 확정: '확정', 잠정: '잠정', 미확인: '확인 중' };

/** 기준 표: 기준 | 내용 | 상태 */
export function rulesTable(rules: RulesData, product: ProductId): string {
  const rows = rulesOf(rules, product)
    .map((r) => {
      const value = formatRuleValue(r);
      const content = value === r.description ? value : `<strong>${escapeHtml(value)}</strong><br />${escapeHtml(r.description)}`;
      return (
        `<tr><th scope="row">${escapeHtml(r.label)}</th>` +
        `<td>${value === r.description ? escapeHtml(content) : content}</td>` +
        `<td><span class="status status-${statusClass(r)}">${STATUS_LABEL[r.status]}</span></td></tr>`
      );
    })
    .join('\n');
  return (
    `<div class="table-wrap"><table class="rules-table">` +
    `<caption>기준일 ${escapeHtml(rules.asOf)} · 상태: 확정(공식 자료 확인), 잠정(발표됐지만 세부 미정이거나 보도 기준), 확인 중(공식 자료로 확인 못 함)</caption>` +
    `<thead><tr><th scope="col">기준</th><th scope="col">내용</th><th scope="col">상태</th></tr></thead>` +
    `<tbody>\n${rows}\n</tbody></table></div>`
  );
}

export function sourcesList(rules: Rule[]): string {
  const items = sourcesOf(rules)
    .map(
      (s) =>
        `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)}</a>` +
        `${s.asOf ? ` (${escapeHtml(s.asOf)})` : ''}</li>`,
    )
    .join('\n');
  return `<ul class="source-list">\n${items}\n</ul>`;
}

function optionsList(rule: Rule): string {
  if (!Array.isArray(rule.value)) throw new Error(`'${rule.id}' 규칙은 목록이 아니에요.`);
  const items = (rule.value as (string | RuleOption)[])
    .map((v) => `<li>${escapeHtml(typeof v === 'string' ? v : v.label)}</li>`)
    .join('');
  return `<ul>${items}</ul>`;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
