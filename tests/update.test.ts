// 12단계: 기준 업데이트 절차. rules.json만 고쳐도 화면이 맞춰지는지, 기준일이 오래되면 경고하는지.
// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pages } from '../pages.config.ts';
import { productTentative, renderContent } from '../src/content/render.ts';
import { daysSince, staleWarning } from '../src/content/freshness.ts';
import { seoHead } from '../src/content/seo.ts';
import { rules, type RulesData } from '../src/data/rules.ts';
import { judgeYouthBogeumjari, TENTATIVE_TAG } from '../src/judge/youthBogeumjari.ts';
import { judgeAnswers } from '../src/result/judgeAnswers.ts';
import { renderResultCard } from '../src/result/resultCard.ts';
import { PRE_LAUNCH_NOTE } from '../src/result/disclaimer.ts';

const root = resolve(import.meta.dirname, '..');
const source = (file: string) => readFileSync(resolve(root, file), 'utf8');

/** 청년미래보금자리론 공식 세부가 나와 rules.json의 '잠정'을 모두 '확정'으로 바꾼 상황 */
const officialYouth: RulesData = {
  ...rules,
  rules: rules.rules.map((r) => (r.product === 'youthBogeumjari' && r.status === '잠정' ? { ...r, status: '확정' as const } : r)),
};
const youthPage = pages.find((p) => p.path === '/youth-bogeumjari/')!;
const ANY_TENTATIVE = /status-tentative|\(잠정\)|잠정이에요|'잠정' 표시/;

describe("rules.json만 고치면 '잠정' 표시가 사라진다", () => {
  it('지금은 청년미래 페이지·제목·첫 화면에 잠정 표시가 있다', () => {
    expect(productTentative(rules, 'youthBogeumjari')).toBe(true);
    expect(renderContent(source(youthPage.file), rules)).toMatch(ANY_TENTATIVE);
    expect(seoHead(youthPage, rules)).toContain('(잠정)');
    expect(renderContent(source('index.html'), rules)).toContain('status-tentative');
  });

  it('about: 청년미래 링크 옆 (출시 전, 잠정)이 사라진다 (상태 범례는 그대로)', () => {
    expect(renderContent(source('about/index.html'), rules)).toContain('(출시 전, 잠정)');
    expect(renderContent(source('about/index.html'), officialYouth)).not.toContain('(출시 전, 잠정)');
  });

  it.each(['youth-bogeumjari/index.html', 'index.html'])(
    '%s: 상태를 확정으로 바꾸면 잠정 표시가 없다 (상태 설명 표의 범례는 빼고)',
    (file) => {
      const html = renderContent(source(file), officialYouth).replace(/<caption>[\s\S]*?<\/caption>/g, '');
      expect(html).not.toMatch(ANY_TENTATIVE);
      expect(html).not.toContain('@if-tentative');
    },
  );

  it('제목·설명·h1에서도 사라진다', () => {
    const head = seoHead(youthPage, officialYouth);
    expect(head).not.toContain('잠정');
    expect(renderContent(youthPage.title, officialYouth)).toBe('청년미래보금자리론 예비 체크');
  });

  it("판정 이유에 '(잠정 기준)'이 붙지 않는다", () => {
    const r = judgeYouthBogeumjari(
      { age: 30, marital: 'single', minorChildren: 0, incomeSelf: 5000, incomeSpouse: 0, houseCount: 0, firstHome: true, price: 30000, houseType: 'nonApartment', area: 59, regulated: false },
      officialYouth,
    );
    expect(r.reasons.join()).not.toContain(TENTATIVE_TAG);
  });

  it('결과 카드에 잠정 배지와 출시 전 안내가 없다', () => {
    const area = document.createElement('div');
    renderResultCard(area, {
      product: 'youthBogeumjari',
      judgement: judgeAnswers('youthBogeumjari', { houseType: 'nonApartment', price: 30000, area: 59, age: 30, marital: 'single', incomeSelf: 5000, houseCount: '0', firstHome: 'yes' }, officialYouth),
      asOf: officialYouth.asOf,
      productTentative: productTentative(officialYouth, 'youthBogeumjari'),
      getShareUrl: () => '',
      onEdit: () => {},
      onRestart: () => {},
    });
    expect(area.querySelector('.badge-tentative')).toBeNull();
    expect(area.textContent).not.toContain(PRE_LAUNCH_NOTE);
  });
});

describe('기준일 경고 (30일)', () => {
  const at = (iso: string) => new Date(iso);

  it('지난 날 수를 한국 날짜로 센다', () => {
    expect(daysSince('2026-12-23', at('2026-12-23T00:00:00+09:00'))).toBe(0);
    expect(daysSince('2026-12-23', at('2027-01-22T23:59:00+09:00'))).toBe(30);
    // UTC로는 아직 1월 22일이지만 한국은 1월 23일
    expect(daysSince('2026-12-23', at('2027-01-22T16:00:00Z'))).toBe(31);
  });

  it('30일까지는 경고 없음, 31일부터 경고', () => {
    expect(staleWarning('2026-12-23', at('2027-01-22T12:00:00+09:00'))).toBeNull();
    const w = staleWarning('2026-12-23', at('2027-01-23T12:00:00+09:00'));
    expect(w).toContain('31일 지났어요');
    expect(w).toContain('UPDATE.md');
  });

  it('형식이 틀린 날짜는 오류', () => {
    expect(() => daysSince('2026/12/23')).toThrow('기준일 형식 오류');
  });
});
