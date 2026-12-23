import type { PageEntry } from '../../pages.config.ts';
import { site } from '../../site.config.ts';
import type { RulesData } from '../data/rules.ts';
import { escapeHtml, renderContent } from './render.ts';

export const absoluteUrl = (path: string) => `${site.url}${path}`;

/** <!-- @seo --> 자리에 들어갈 title, description, canonical, Open Graph 태그 */
export function seoHead(page: PageEntry, rules: RulesData): string {
  const title = renderContent(page.docTitle, rules);
  const description = renderContent(page.description, rules);
  const url = absoluteUrl(page.path);
  const image = absoluteUrl(site.ogImage.path);
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  return [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(site.name)}" />`,
    `<meta property="og:locale" content="${site.locale}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="${site.ogImage.width}" />`,
    `<meta property="og:image:height" content="${site.ogImage.height}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(site.ogImage.alt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    ...verificationTags(page.path),
  ].join('\n    ');
}

/** 검색 등록 소유 확인 메타 태그. 첫 화면(/)에만, 코드가 있을 때만 넣습니다. */
export function verificationTags(path: string, codes: { google: string; naver: string } = site.verification): string[] {
  if (path !== '/') return [];
  const tags: string[] = [];
  if (codes.google) tags.push(`<meta name="google-site-verification" content="${escapeHtml(codes.google)}" />`);
  if (codes.naver) tags.push(`<meta name="naver-site-verification" content="${escapeHtml(codes.naver)}" />`);
  return tags;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

/** 화면에 보이는 FAQ(.faq-item의 h3와 답)를 그대로 읽어 옵니다. 구조화 데이터와 화면 글이 어긋나지 않게 합니다. */
export function extractFaq(html: string): FaqEntry[] {
  const items: FaqEntry[] = [];
  for (const m of html.matchAll(/<div class="faq-item">\s*<h3>([\s\S]*?)<\/h3>([\s\S]*?)<\/div>/g)) {
    items.push({ question: htmlToText(m[1]), answer: htmlToText(m[2]) });
  }
  return items;
}

function htmlToText(html: string): string {
  return html
    .replace(/<\/li>\s*<li>/g, ', ')
    .replace(/<\/(p|h3|ul|ol)>|<(p|ul|ol)>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** FAQPage 구조화 데이터 (JSON-LD). FAQ가 없으면 빈 문자열 */
export function faqJsonLd(html: string): string {
  const faq = extractFaq(html);
  if (faq.length === 0) return '';
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
  // </script> 등이 끼어들지 않게 < 를 이스케이프
  const json = JSON.stringify(data, null, 2).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">\n${json}\n</script>`;
}

/** sitemap.xml */
export function sitemapXml(pageList: PageEntry[], lastmod: string): string {
  const urls = pageList
    .map((p) => `  <url>\n    <loc>${absoluteUrl(p.path)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** robots.txt */
export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('/sitemap.xml')}\n`;
}
