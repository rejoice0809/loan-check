import type { AdsConfig } from './src/content/ads.ts';

// 사이트 설정. 주소는 여기 한 곳에서만 바꿉니다 (canonical, Open Graph, sitemap.xml, robots.txt가 모두 이 값을 씀).
export const site = {
  /** 사이트 주소 (끝에 / 없이) */
  url: 'https://loan.rejoice.kr',
  /** Open Graph site_name */
  name: '전세대출·보금자리론 자격 체크',
  locale: 'ko_KR',
  /** 공유 이미지 (public/og.png, 1200×630) */
  ogImage: { path: '/og.png', width: 1200, height: 630, alt: '전세대출·보금자리론 자격 체크 - 2027년 1월 바뀌는 기준으로 미리 확인' },
  /**
   * 검색 등록 소유 확인 코드 (메타 태그 방식). 첫 화면(/)에만 넣습니다. 비어 있으면 태그를 넣지 않습니다.
   * google: 구글 서치 콘솔 → URL 접두어 → HTML 태그의 content 값
   * naver: 네이버 서치어드바이저 → 사이트 등록 → HTML 태그의 content 값
   */
  verification: { google: 'tIOt84nYDCLnwORrNfWQeheW6aZdwTzZbR_xSq3otlQ', naver: '11bb2203d9859cb3cfc2ddc65bfce5223a4434d0' },
} as const;

/**
 * 광고 설정 (Google AdSense). 승인 전에는 adsEnabled를 false로 둡니다.
 * false면 광고 스크립트와 광고 자리가 HTML에 전혀 들어가지 않아요.
 * 켤 때: client에 게시자 ID, slots에 자리별 광고 단위 ID를 넣고, 개인정보처리방침의 '광고와 방문 분석 쿠키'를 먼저 고칩니다.
 */
export const ads: AdsConfig = {
  adsEnabled: false,
  client: '',
  slots: { content: '', beforeFaq: '' },
};
