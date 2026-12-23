import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { pages } from '../pages.config.ts';
import { renderContent, escapeHtml } from './content/render.ts';
import { ads } from '../site.config.ts';
import { renderAds, type AdsConfig } from './content/ads.ts';
import { staleWarning } from './content/freshness.ts';
import { faqJsonLd, robotsTxt, seoHead, sitemapXml } from './content/seo.ts';
import { rules } from './data/rules.ts';
import { disclaimerText } from './result/disclaimer.ts';

const partialDir = resolve(dirname(fileURLToPath(import.meta.url)), 'partials');

/**
 * 각 HTML의 <!-- @header --> / <!-- @footer --> 자리에 공통 헤더·푸터를 넣습니다.
 * 빌드 결과 HTML에 그대로 들어가므로 자바스크립트 없이도 보입니다.
 * 현재 페이지 링크에는 aria-current="page"를 붙이고, 푸터의 <!-- @disclaimer -->에는
 * rules.json 기준일이 들어간 면책 문구를 넣습니다.
 * 본문의 {{v:규칙id}} 같은 자리표시를 rules.json 값으로 바꾸고(src/content/render.ts),
 * <!-- @seo --> 자리에 title·description·canonical·Open Graph 태그를 넣습니다.
 * <!-- @ad:이름 --> 자리에는 광고 설정(site.config.ts의 ads)에 따라 광고를 넣거나 자리표시를 지웁니다.
 * FAQ가 있는 페이지에는 화면의 FAQ를 읽어 FAQPage 구조화 데이터(JSON-LD)를 </head> 앞에 넣습니다.
 */
export function applyPartials(html: string, pagePath: string, read = readPartial, adsConfig: AdsConfig = ads): string {
  const withPartials = html
    .replace('<!-- @header -->', markCurrent(read('header'), pagePath))
    .replace('<!-- @footer -->', markCurrent(read('footer'), pagePath))
    .replace('<!-- @disclaimer -->', escapeHtml(disclaimerText(rules.asOf)));
  let out = renderContent(withPartials, rules);
  if (out.includes('<!-- @seo -->')) {
    const page = pages.find((x) => x.path === pagePath);
    if (!page) throw new Error(`pages.config.ts에 '${pagePath}' 페이지가 없어요.`);
    out = out.replace('<!-- @seo -->', seoHead(page, rules));
  }
  out = renderAds(out, adsConfig);
  const jsonLd = faqJsonLd(out);
  if (jsonLd) out = out.replace('</head>', `  ${jsonLd}\n  </head>`);
  return out;
}

function readPartial(name: string): string {
  return readFileSync(resolve(partialDir, `${name}.html`), 'utf8').trim();
}

function markCurrent(html: string, pagePath: string): string {
  return html.replace(`href="${pagePath}"`, `href="${pagePath}" aria-current="page"`);
}

/** HTML 파일 경로(/bogeumjari/index.html)를 사이트 주소(/bogeumjari/)로 바꿉니다. */
export function toPagePath(htmlPath: string): string {
  return htmlPath.replace(/index\.html$/, '');
}

export function partialsPlugin(): Plugin {
  return {
    name: 'loan-check-partials',
    transformIndexHtml: {
      order: 'pre',
      handler: (html, ctx) => applyPartials(html, toPagePath(ctx.path)),
    },
    // 기준일이 30일 넘게 지났으면 빌드 때 경고 (빌드는 계속)
    buildStart() {
      const warning = staleWarning(rules.asOf);
      if (warning) this.warn(warning);
    },
    // 빌드 결과에 sitemap.xml과 robots.txt를 만듭니다.
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(pages, rules.asOf) });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt() });
    },
  };
}
