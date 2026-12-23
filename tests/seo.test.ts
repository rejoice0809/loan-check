import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pages } from '../pages.config.ts';
import { site } from '../site.config.ts';
import { extractFaq, faqJsonLd, robotsTxt, sitemapXml, verificationTags } from '../src/content/seo.ts';
import { rules } from '../src/data/rules.ts';
import { applyPartials } from '../src/partials.ts';

const root = resolve(import.meta.dirname, '..');
const built = (p: (typeof pages)[number]) => applyPartials(readFileSync(resolve(root, p.file), 'utf8'), p.path);
const meta = (html: string, attr: 'name' | 'property', key: string) =>
  html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];

describe('페이지마다 SEO 태그', () => {
  it.each(pages)('$path: title, description, canonical, Open Graph', (p) => {
    const html = built(p);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = meta(html, 'name', 'description');
    expect(title).toBeTruthy();
    expect(description).toBeTruthy();
    expect(description!.length).toBeGreaterThan(30);
    expect(html).toContain(`<link rel="canonical" href="${site.url}${p.path}" />`);
    expect(meta(html, 'property', 'og:title')).toBe(title);
    expect(meta(html, 'property', 'og:description')).toBe(description);
    expect(meta(html, 'property', 'og:url')).toBe(`${site.url}${p.path}`);
    expect(meta(html, 'property', 'og:image')).toBe(`${site.url}/og.png`);
    expect(meta(html, 'property', 'og:image:width')).toBe('1200');
    expect(meta(html, 'property', 'og:image:height')).toBe('630');
    expect(meta(html, 'property', 'og:locale')).toBe('ko_KR');
    expect(meta(html, 'name', 'twitter:card')).toBe('summary_large_image');
    // 제목·설명에 남은 자리표시가 없고 숫자는 rules.json 값
    expect(title).not.toContain('{{');
    expect(html.match(/<title>/g)).toHaveLength(1);
  });

  it('제목·설명은 페이지마다 다르다', () => {
    const titles = pages.map((p) => built(p).match(/<title>([^<]+)<\/title>/)?.[1]);
    const descriptions = pages.map((p) => meta(built(p), 'name', 'description'));
    expect(new Set(titles).size).toBe(pages.length);
    expect(new Set(descriptions).size).toBe(pages.length);
  });

  it('1주택자 전세 제목의 보증비율은 rules.json 값', () => {
    const p = pages.find((x) => x.name === 'jeonse-1house')!;
    expect(built(p)).toContain('<title>1주택자 전세대출 2027년 1월 변경 체크 | 보증비율 70%·만기연장</title>');
  });
});

describe('FAQPage 구조화 데이터', () => {
  const products = pages.filter((p) => ['jeonse-1house', 'bogeumjari', 'youth-bogeumjari'].includes(p.name));

  it.each(products)('$path: 화면의 FAQ와 같은 질문·답이 들어간다', (p) => {
    const html = built(p);
    const script = html.match(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/);
    expect(script).not.toBeNull();
    const data = JSON.parse(script![1]);
    expect(data['@context']).toBe('https://schema.org');
    expect(data['@type']).toBe('FAQPage');
    const visible = extractFaq(html);
    expect(visible.length).toBeGreaterThanOrEqual(5);
    expect(data.mainEntity).toHaveLength(visible.length);
    for (const [i, q] of data.mainEntity.entries()) {
      expect(q['@type']).toBe('Question');
      expect(q.name).toBe(visible[i].question);
      expect(q.acceptedAnswer['@type']).toBe('Answer');
      expect(q.acceptedAnswer.text).toBe(visible[i].answer);
      expect(q.acceptedAnswer.text.length).toBeGreaterThan(10);
      expect(q.acceptedAnswer.text).not.toMatch(/[<>]|\{\{/);
    }
    // JSON-LD는 head 안에 있음
    expect(html.indexOf('application/ld+json')).toBeLessThan(html.indexOf('</head>'));
  });

  it.each(pages.filter((p) => !products.includes(p)))('$path: FAQ가 없는 페이지에는 넣지 않는다', (p) => {
    expect(built(p)).not.toContain('application/ld+json');
  });

  it('답의 목록과 상태 표시는 글로 바뀐다', () => {
    const faq = extractFaq(
      '<div class="faq-item"><h3>Q</h3><p>만 39세 이하예요<span class="status-mark">(잠정)</span>.</p><ul><li>가</li><li>나</li></ul></div>',
    );
    expect(faq).toEqual([{ question: 'Q', answer: '만 39세 이하예요(잠정). 가, 나' }]);
  });

  it('</script>가 끼어들 수 없다', () => {
    const out = faqJsonLd('<div class="faq-item"><h3>a &lt;/script&gt; b</h3><p>답입니다 &lt;b&gt;</p></div>');
    expect(out.match(/<\/script>/g)).toHaveLength(1);
    expect(out).toContain('\\u003c/script>');
  });
});

describe('sitemap.xml, robots.txt', () => {
  it('sitemap에 모든 페이지가 사이트 주소와 기준일로 들어간다', () => {
    const xml = sitemapXml(pages, rules.asOf);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml.match(/<url>/g)).toHaveLength(pages.length);
    for (const p of pages) expect(xml).toContain(`<loc>${site.url}${p.path}</loc>`);
    expect(xml.match(/<lastmod>2026-12-23<\/lastmod>/g)).toHaveLength(pages.length);
  });

  it('robots.txt는 모두 허용하고 sitemap 주소를 알린다', () => {
    expect(robotsTxt()).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
  });
});

describe('사이트 주소는 설정값 하나', () => {
  it('site.config.ts 말고는 페이지·소스에 사이트 주소를 직접 쓰지 않는다', () => {
    const files = [...pages.map((p) => resolve(root, p.file)), ...walk(resolve(root, 'src')), resolve(root, 'vite.config.ts')];
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toContain('loan.rejoice.kr');
    expect(site.url).toBe('https://loan.rejoice.kr');
    expect(site.url.endsWith('/')).toBe(false);
  });
});

describe('OG 이미지', () => {
  it('public/og.png는 1200×630 PNG', () => {
    const png = readFileSync(resolve(root, 'public/og.png'));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    expect(png.length).toBeLessThan(1024 * 1024);
  });
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe('검색 등록 소유 확인 메타 태그', () => {
  const codes = { google: 'g-code_123', naver: 'n-code456' };

  it('첫 화면에만 구글·네이버 태그를 넣는다', () => {
    expect(verificationTags('/', codes)).toEqual([
      '<meta name="google-site-verification" content="g-code_123" />',
      '<meta name="naver-site-verification" content="n-code456" />',
    ]);
    expect(verificationTags('/bogeumjari/', codes)).toEqual([]);
  });

  it('코드가 비어 있으면 태그를 넣지 않는다', () => {
    expect(verificationTags('/', { google: '', naver: '' })).toEqual([]);
    expect(verificationTags('/', { google: '', naver: 'n' })).toHaveLength(1);
  });

  it('코드 안의 따옴표는 이스케이프한다', () => {
    expect(verificationTags('/', { google: 'a"b', naver: '' })[0]).toContain('content="a&quot;b"');
  });

  it('지금 설정값대로 첫 화면에 들어간다', () => {
    const home = built(pages.find((p) => p.path === '/')!);
    expect(home.includes('google-site-verification')).toBe(site.verification.google.length > 0);
    expect(home.includes('naver-site-verification')).toBe(site.verification.naver.length > 0);
  });
});
