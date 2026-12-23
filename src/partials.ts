import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const partialDir = resolve(dirname(fileURLToPath(import.meta.url)), 'partials');

/**
 * 각 HTML의 <!-- @header --> / <!-- @footer --> 자리에 공통 헤더·푸터를 넣습니다.
 * 빌드 결과 HTML에 그대로 들어가므로 자바스크립트 없이도 보입니다.
 * 현재 페이지 링크에는 aria-current="page"를 붙입니다.
 */
export function applyPartials(html: string, pagePath: string, read = readPartial): string {
  return html
    .replace('<!-- @header -->', markCurrent(read('header'), pagePath))
    .replace('<!-- @footer -->', markCurrent(read('footer'), pagePath));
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
  };
}
