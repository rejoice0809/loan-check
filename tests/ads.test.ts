import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pages } from '../pages.config.ts';
import { ads } from '../site.config.ts';
import { renderAds, type AdsConfig } from '../src/content/ads.ts';
import { applyPartials } from '../src/partials.ts';

const root = resolve(import.meta.dirname, '..');
const source = (file: string) => readFileSync(resolve(root, file), 'utf8');
const PRODUCT_FILES = ['jeonse-1house/index.html', 'bogeumjari/index.html', 'youth-bogeumjari/index.html'];

const on: AdsConfig = {
  adsEnabled: true,
  client: 'ca-pub-1234567890123456',
  slots: { content: '1111111111', beforeFaq: '2222222222' },
};
const off: AdsConfig = { ...on, adsEnabled: false };
const page = '<html><head>\n  </head><body><p>a</p><!-- @ad:content --><p>b</p><!-- @ad:beforeFaq --></body></html>';

describe('광고 설정', () => {
  it('공개 전 설정은 광고 꺼짐', () => {
    expect(ads.adsEnabled).toBe(false);
  });
});

describe('adsEnabled=false', () => {
  it('자리표시만 지우고 아무것도 넣지 않는다', () => {
    const html = renderAds(page, off);
    expect(html).toBe('<html><head>\n  </head><body><p>a</p><p>b</p></body></html>');
  });

  it.each(pages)('$path: 빌드 결과에 광고 스크립트·자리·자리표시가 전혀 없다', (p) => {
    const html = applyPartials(source(p.file), p.path, undefined, off);
    expect(html).not.toMatch(/googlesyndication|adsbygoogle|ad-slot|@ad:/);
  });

  it('게시자 ID가 비어 있어도 오류 없이 빌드된다', () => {
    expect(() => renderAds(page, { ...off, client: '', slots: { content: '', beforeFaq: '' } })).not.toThrow();
  });
});

describe('adsEnabled=true', () => {
  const html = renderAds(page, on);

  it("자리마다 '광고' 표시와 광고 단위를 넣는다", () => {
    expect(html.match(/<aside class="ad-slot" aria-label="광고"><p class="ad-label">광고<\/p>/g)).toHaveLength(2);
    expect(html).toContain('data-ad-client="ca-pub-1234567890123456" data-ad-slot="1111111111"');
    expect(html).toContain('data-ad-slot="2222222222"');
  });

  it('AdSense 스크립트는 </head> 앞에 한 번만 넣는다', () => {
    const scripts = html.match(/<script async src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-1234567890123456" crossorigin="anonymous"><\/script>/g);
    expect(scripts).toHaveLength(1);
    expect(html.indexOf('adsbygoogle.js')).toBeLessThan(html.indexOf('</head>'));
  });

  it('광고 자리가 없는 페이지에는 스크립트도 넣지 않는다', () => {
    expect(renderAds('<html><head></head><body></body></html>', on)).not.toContain('googlesyndication');
  });

  it('게시자 ID·광고 단위 ID가 잘못되면 빌드를 멈춘다', () => {
    expect(() => renderAds(page, { ...on, client: '' })).toThrow('게시자 ID');
    expect(() => renderAds(page, { ...on, client: 'pub-123' })).toThrow('게시자 ID');
    expect(() => renderAds(page, { ...on, slots: { content: '', beforeFaq: '2' } })).toThrow('ads.slots.content');
  });

  it('모르는 자리 이름은 꺼져 있어도 빌드를 멈춘다', () => {
    expect(() => renderAds('<!-- @ad:sidebar -->', off)).toThrow('알 수 없는 광고 자리');
  });
});

describe('상품 페이지의 광고 자리', () => {
  it.each(PRODUCT_FILES)('%s: 본문 중간과 FAQ 바로 앞에 하나씩', (file) => {
    const html = source(file);
    expect(html.match(/<!-- @ad:content -->/g)).toHaveLength(1);
    expect(html.match(/<!-- @ad:beforeFaq -->/g)).toHaveLength(1);
    expect(html).toMatch(/<!-- @ad:beforeFaq -->\s*<section class="content-section faq"/);
  });

  it.each(PRODUCT_FILES)('%s: 결과 카드(버튼)와 광고 사이에 본문 섹션이 있다', (file) => {
    const html = source(file);
    const wizardEnd = html.indexOf('</section>', html.indexOf('data-wizard'));
    const firstAd = html.indexOf('<!-- @ad:');
    expect(firstAd).toBeGreaterThan(wizardEnd);
    expect(html.slice(wizardEnd + '</section>'.length, firstAd)).toContain('<section class="content-section">');
  });

  it.each(PRODUCT_FILES)('%s: 본문(결과 아래~기준 표 앞)이 600자 이상', (file) => {
    const p = pages.find((x) => x.file === file)!;
    const html = applyPartials(source(file), p.path, undefined, off);
    const main = html.slice(html.indexOf('</noscript>'), html.indexOf('<h2>기준 표</h2>'));
    const text = main.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    expect(text.length).toBeGreaterThanOrEqual(600);
    expect(text.length).toBeLessThanOrEqual(1100);
  });
});
