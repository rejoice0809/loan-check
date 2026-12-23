import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pages } from '../pages.config.ts';
import { formatRuleValue, renderContent } from '../src/content/render.ts';
import { getRule, rules, rulesOf, type RulesData } from '../src/data/rules.ts';
import { applyPartials } from '../src/partials.ts';

const root = resolve(import.meta.dirname, '..');
/** 빌드 때와 같은 방식으로 만든 페이지 HTML */
const built = (file: string, path: string) => applyPartials(readFileSync(resolve(root, file), 'utf8'), path);
const page = (name: string) => pages.find((p) => p.name === name)!;
const html = (name: string) => built(page(name).file, page(name).path);

function withRule(id: string, patch: Partial<RulesData['rules'][number]>): RulesData {
  return { ...rules, rules: rules.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) };
}

describe('자리표시 바꾸기', () => {
  it('규칙 값을 읽기 쉬운 글로 바꾼다', () => {
    expect(renderContent('{{v:bogeumjari.priceCap}}', rules)).toBe('6억원');
    expect(renderContent('{{v:jeonse1house.guaranteeRatio.capital}}', rules)).toBe('70%');
    expect(renderContent('{{v:bogeumjari.ltv.regulatedDeduction}}', rules)).toBe('10%p');
    expect(renderContent('{{v:youthBogeumjari.maxAge}}', rules)).toBe('만 39세');
    expect(renderContent('{{v:youthBogeumjari.maxArea}}', rules)).toBe('85㎡');
    expect(renderContent('{{v:youthBogeumjari.launch}}', rules)).toBe('2027년 1월');
    expect(renderContent('{{v:bogeumjari.incomeReviewChange}}', rules)).toBe('2027년 1월 25일');
    expect(renderContent('{{v:bogeumjari.maxLoan.base}}', rules)).toBe('3억 6,000만원');
    expect(renderContent('{{asOf}}', rules)).toBe(rules.asOf);
  });

  it('상태 표시는 잠정·확인 중일 때만 붙는다', () => {
    expect(renderContent('{{s:youthBogeumjari.maxAge}}', rules)).toContain('(잠정)');
    expect(renderContent('{{s:jeonse1house.guaranteeRatio.appliesToRenewal}}', rules)).toContain('(확인 중)');
    expect(renderContent('{{s:bogeumjari.priceCap}}', rules)).toBe('');
  });

  it("rules.json에서 상태를 확정으로 바꾸면 '(잠정)'이 사라진다", () => {
    expect(renderContent('{{s:youthBogeumjari.maxAge}}', withRule('youthBogeumjari.maxAge', { status: '확정' }))).toBe('');
  });

  it('rules.json 값이 바뀌면 본문 숫자도 따라 바뀐다', () => {
    expect(renderContent('{{v:bogeumjari.priceCap}}', withRule('bogeumjari.priceCap', { value: 65000 }))).toBe('6억 5,000만원');
  });

  it('없는 규칙이나 알 수 없는 자리표시는 빌드를 멈춘다', () => {
    expect(() => renderContent('{{v:no.such}}', rules)).toThrow();
    expect(() => renderContent('{{oops}}', rules)).toThrow('알 수 없는 자리표시');
    expect(() => renderContent('<!-- @rules-table:nope -->', rules)).toThrow();
  });

  it('선택지 목록을 만든다', () => {
    const out = renderContent('{{options:jeonse1house.nonResident.exceptions}}', rules);
    expect(out.match(/<li>/g)).toHaveLength(5);
  });

  it('값이 참·거짓·코드면 설명 문장을 쓴다', () => {
    const rule = getRule(rules, 'jeonse1house.nonResident.restriction');
    expect(formatRuleValue(rule)).toBe(rule.description);
  });
});

describe('모든 페이지', () => {
  it.each(pages)('$file: 자리표시가 모두 바뀌었다', (p) => {
    const out = built(p.file, p.path);
    expect(out).not.toMatch(/\{\{|<!-- @/);
  });
});

describe('상품 페이지 본문 (자바스크립트 없이 보이는 HTML)', () => {
  it.each([
    ['jeonse-1house', 'jeonse1house'],
    ['bogeumjari', 'bogeumjari'],
    ['youth-bogeumjari', 'youthBogeumjari'],
  ] as const)('%s: 기준 표, FAQ 5~7개, 출처, 기준일', (name, product) => {
    const out = html(name);
    // 질문 화면 자리가 본문보다 앞 (본문은 결과 아래)
    expect(out.indexOf('data-wizard=')).toBeLessThan(out.indexOf('class="rules-table"'));
    // 기준 표: 상품 규칙마다 한 줄
    const rows = out.match(/<tr><th scope="row">/g) ?? [];
    expect(rows).toHaveLength(rulesOf(rules, product).length);
    // FAQ
    const faqs = out.match(/<div class="faq-item">/g) ?? [];
    expect(faqs.length).toBeGreaterThanOrEqual(5);
    expect(faqs.length).toBeLessThanOrEqual(7);
    // 출처: 상품 규칙의 출처 주소가 모두 있음
    for (const r of rulesOf(rules, product)) expect(out).toContain(`href="${r.sourceUrl}"`);
    expect(out).toContain(`<time datetime="${rules.asOf}">${rules.asOf}</time>`);
  });

  it('1주택자 전세: 보증비율 숫자가 rules.json과 같다', () => {
    const out = html('jeonse-1house');
    expect(out).toContain('수도권·규제지역 70%');
    expect(out).toContain('그 외 지역 80%');
  });

  it('보금자리론: 소득·집값·한도 숫자가 rules.json과 같다', () => {
    const out = html('bogeumjari');
    for (const text of ['연소득 7,000만원 이하', '8,500만원', '9,000만원', '1억원까지', '주택가격 6억원 이하', '최대한도는 3억 6,000만원', '4억 2,000만원', 'DTI) 60%', '271점']) {
      expect(out).toContain(text);
    }
  });

  it("청년미래: 보도 기준 값에 '(잠정)' 표시가 있다", () => {
    const out = html('youth-bogeumjari');
    expect(out).toContain('만 39세 이하');
    expect(out).toContain('85㎡ 이하');
    expect(out).toMatch(/85㎡ 이하예요<span class="status-mark status-tentative">\(잠정\)<\/span>/);
  });
});

describe('첫 화면', () => {
  it("상품 카드 3개와 '1월부터 바뀌는 것' 3줄", () => {
    const out = html('index');
    expect(out.match(/<a class="product-card" href="\/(jeonse-1house|bogeumjari|youth-bogeumjari)\/">/g)).toHaveLength(3);
    const changes = out.slice(out.indexOf('<ol class="changes">'), out.indexOf('</ol>'));
    expect(changes.match(/<li>/g)).toHaveLength(3);
    expect(changes).toContain('수도권·규제지역 70%');
    expect(changes).toContain('2027년 1월');
  });
});

describe('소개·개인정보·변경 이력', () => {
  it('about: 운영 목적과 대출 중개·권유 아님', () => {
    const out = html('about');
    expect(out).toContain('운영 목적');
    expect(out).toContain('중개하거나 권유하지 않아요');
  });

  it('privacy: 입력값 저장·전송 안 함, 광고·분석 쿠키 안내', () => {
    const out = html('privacy');
    expect(out).toContain('저장하거나 보내지 않아요');
    expect(out).toContain('쿠키');
    expect(out).toContain('AdSense');
  });

  it('changelog: 날짜가 있는 기록이 있다', () => {
    expect(html('changelog')).toMatch(/<time datetime="\d{4}-\d{2}-\d{2}">/);
  });
});
