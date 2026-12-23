// 사이트의 모든 페이지 목록. vite.config.ts(빌드 입력)와 테스트가 함께 사용합니다.
export interface PageEntry {
  /** 빌드 입력 이름 */
  name: string;
  /** 프로젝트 루트 기준 HTML 파일 경로 */
  file: string;
  /** 사이트 주소 경로 */
  path: string;
  /** 페이지 제목(h1) */
  title: string;
}

export const pages: PageEntry[] = [
  { name: 'index', file: 'index.html', path: '/', title: '전세대출·보금자리론 자격 체크' },
  { name: 'jeonse-1house', file: 'jeonse-1house/index.html', path: '/jeonse-1house/', title: '1주택자 전세대출 1월 변경 체크' },
  { name: 'bogeumjari', file: 'bogeumjari/index.html', path: '/bogeumjari/', title: '보금자리론 자격 체크' },
  { name: 'youth-bogeumjari', file: 'youth-bogeumjari/index.html', path: '/youth-bogeumjari/', title: '청년미래보금자리론 예비 체크 (잠정)' },
  { name: 'about', file: 'about/index.html', path: '/about/', title: '사이트 소개' },
  { name: 'privacy', file: 'privacy/index.html', path: '/privacy/', title: '개인정보처리방침' },
  { name: 'changelog', file: 'changelog/index.html', path: '/changelog/', title: '변경 이력' },
];
