import { escapeHtml } from './render.ts';

/** 광고 자리 이름. 상품 페이지 HTML의 <!-- @ad:이름 --> 자리표시와 같습니다. */
export type AdSlotName = 'content' | 'beforeFaq';

export interface AdsConfig {
  /** false면 광고 코드를 전혀 넣지 않습니다 (스크립트도, 빈 자리도 없음). AdSense 승인 뒤에만 true로. */
  adsEnabled: boolean;
  /** AdSense 게시자 ID (예: ca-pub-1234567890123456) */
  client: string;
  /** 자리별 광고 단위 ID (AdSense → 광고 → 광고 단위별) */
  slots: Record<AdSlotName, string>;
}

const AD_PLACEHOLDER = /<!-- @ad:(\w+) -->/g;
const ADSENSE_SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

/**
 * <!-- @ad:이름 --> 자리표시를 광고로 바꿉니다.
 * - adsEnabled가 false면 자리표시를 지우기만 합니다.
 * - true면 자리마다 '광고' 표시가 붙은 광고 단위를 넣고, 광고가 있는 페이지의 </head> 앞에 AdSense 스크립트를 한 번 넣습니다.
 * 설정이 비었거나 모르는 자리 이름이 있으면 오류를 던져 빌드를 멈춥니다.
 */
export function renderAds(html: string, config: AdsConfig): string {
  const names = [...html.matchAll(AD_PLACEHOLDER)].map((m) => m[1]);
  for (const name of names) {
    if (!(name in config.slots)) throw new Error(`알 수 없는 광고 자리: ${name}`);
  }
  if (!config.adsEnabled) return html.replace(AD_PLACEHOLDER, '');
  if (names.length === 0) return html;

  if (!/^ca-pub-\d{16}$/.test(config.client)) {
    throw new Error('광고를 켜려면 site.config.ts의 ads.client에 AdSense 게시자 ID(ca-pub-숫자16자리)를 넣어야 해요.');
  }
  const out = html.replace(AD_PLACEHOLDER, (_, name: AdSlotName) => adUnit(config, name));
  const script = `<script async src="${ADSENSE_SRC}?client=${config.client}" crossorigin="anonymous"></script>`;
  return out.replace('</head>', `  ${script}\n  </head>`);
}

function adUnit(config: AdsConfig, name: AdSlotName): string {
  const slot = config.slots[name];
  if (!/^\d+$/.test(slot)) throw new Error(`광고를 켜려면 site.config.ts의 ads.slots.${name}에 광고 단위 ID(숫자)를 넣어야 해요.`);
  return (
    `<aside class="ad-slot" aria-label="광고">` +
    `<p class="ad-label">광고</p>` +
    `<ins class="adsbygoogle" style="display:block" data-ad-client="${escapeHtml(config.client)}" data-ad-slot="${escapeHtml(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins>` +
    `<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>` +
    `</aside>`
  );
}
