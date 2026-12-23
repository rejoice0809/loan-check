import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pages } from '../pages.config.ts';
import { rules } from '../src/data/rules.ts';
import { applyPartials, toPagePath } from '../src/partials.ts';
import { disclaimerText } from '../src/result/disclaimer.ts';

const root = resolve(import.meta.dirname, '..');

describe('페이지 뼈대', () => {
  it('7개 페이지가 등록돼 있다', () => {
    expect(pages.map((p) => p.name)).toEqual([
      'index',
      'jeonse-1house',
      'bogeumjari',
      'youth-bogeumjari',
      'about',
      'privacy',
      'changelog',
    ]);
  });

  it.each(pages)('$file: lang="ko", 제목, 공통 헤더·푸터 자리, styles.css를 가진다', (page) => {
    const path = resolve(root, page.file);
    expect(existsSync(path)).toBe(true);
    const html = readFileSync(path, 'utf8');
    expect(html).toContain('<html lang="ko">');
    expect(html).toContain(`<h1>${page.title}</h1>`);
    expect(html).toContain('<!-- @header -->');
    expect(html).toContain('<!-- @footer -->');
    expect(html).toContain('href="/src/styles.css"');
  });
});

describe('공통 헤더·푸터', () => {
  it('자리 표시를 헤더·푸터로 바꾸고 현재 페이지 링크를 표시한다', () => {
    const html = applyPartials('<!-- @header --><main></main><!-- @footer -->', '/privacy/');
    expect(html).toContain('<header class="site-header">');
    expect(html).toContain('<footer class="site-footer">');
    expect(html).toContain('href="/privacy/" aria-current="page"');
    expect(html).not.toContain('<!-- @');
  });

  it('푸터에 rules.json 기준일이 들어간 면책 문구를 넣는다 (자바스크립트 없이 보임)', () => {
    const html = applyPartials('<!-- @footer -->', '/');
    expect(html).toContain(disclaimerText(rules.asOf));
    expect(html).toContain(`기준일: ${rules.asOf}.`);
  });

  it('HTML 경로를 사이트 주소로 바꾼다', () => {
    expect(toPagePath('/index.html')).toBe('/');
    expect(toPagePath('/bogeumjari/index.html')).toBe('/bogeumjari/');
    expect(toPagePath('/bogeumjari/')).toBe('/bogeumjari/');
  });
});

describe('404 페이지', () => {
  const html = readFileSync(resolve(root, '404.html'), 'utf8');

  it('한국어 404 화면이 있고, 검색에 나오지 않게 noindex를 단다', () => {
    expect(html).toContain('<html lang="ko">');
    expect(html).toContain('<h1>페이지를 찾을 수 없어요</h1>');
    expect(html).toContain('<meta name="robots" content="noindex" />');
  });

  it('링크와 파일 주소는 모두 /로 시작한다 (어느 주소에서 열려도 동작)', () => {
    for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) expect(m[1].startsWith('/')).toBe(true);
  });

  it('공통 헤더·푸터가 들어가고 sitemap 대상(pages 목록)에는 없다', () => {
    const out = applyPartials(html, '/404.html');
    expect(out).toContain('<header class="site-header">');
    expect(out).toContain(disclaimerText(rules.asOf));
    expect(out).not.toContain('<!-- @');
    expect(pages.some((p) => p.file === '404.html')).toBe(false);
  });
});
