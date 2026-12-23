// 사이트 설정. 주소는 여기 한 곳에서만 바꿉니다 (canonical, Open Graph, sitemap.xml, robots.txt가 모두 이 값을 씀).
export const site = {
  /** 사이트 주소 (끝에 / 없이) */
  url: 'https://loan.rejoice.kr',
  /** Open Graph site_name */
  name: '전세대출·보금자리론 자격 체크',
  locale: 'ko_KR',
  /** 공유 이미지 (public/og.png, 1200×630) */
  ogImage: { path: '/og.png', width: 1200, height: 630, alt: '전세대출·보금자리론 자격 체크 - 2027년 1월 바뀌는 기준으로 미리 확인' },
} as const;
