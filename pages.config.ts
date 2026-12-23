// 사이트의 모든 페이지 목록. vite.config.ts(빌드 입력), SEO 태그, sitemap.xml, 테스트가 함께 사용합니다.
export interface PageEntry {
  /** 빌드 입력 이름 */
  name: string;
  /** 프로젝트 루트 기준 HTML 파일 경로 */
  file: string;
  /** 사이트 주소 경로 */
  path: string;
  /** 페이지 제목(h1) */
  title: string;
  /** 브라우저 탭·검색 결과 제목(<title>). {{v:규칙id}} 자리표시를 쓸 수 있음 */
  docTitle: string;
  /** 검색 결과 설명(meta description). {{v:규칙id}} 자리표시를 쓸 수 있음 */
  description: string;
}

export const pages: PageEntry[] = [
  {
    name: 'index',
    file: 'index.html',
    path: '/',
    title: '전세대출·보금자리론 자격 체크',
    docTitle: '전세대출·보금자리론 자격 체크 | 2027년 1월 변경 반영',
    description:
      '1주택자 전세대출 보증비율 {{v:jeonse1house.guaranteeRatio.capital}} 축소, 보금자리론 자격, 청년미래보금자리론 예비 조건을 몇 가지 질문으로 미리 확인해 보세요. 입력값은 저장하지 않아요.',
  },
  {
    name: 'jeonse-1house',
    file: 'jeonse-1house/index.html',
    path: '/jeonse-1house/',
    title: '1주택자 전세대출 1월 변경 체크',
    docTitle: '1주택자 전세대출 2027년 1월 변경 체크 | 보증비율 {{v:jeonse1house.guaranteeRatio.capital}}·만기연장',
    description:
      '2027년 1월 1일부터 1주택자 전세대출 보증비율이 수도권·규제지역 {{v:jeonse1house.guaranteeRatio.capital}}, 그 외 {{v:jeonse1house.guaranteeRatio.other}}로 줄고 비거주 1주택자는 신규·만기연장이 제한돼요. 내가 해당되는지 확인해 보세요.',
  },
  {
    name: 'bogeumjari',
    file: 'bogeumjari/index.html',
    path: '/bogeumjari/',
    title: '보금자리론 자격 체크',
    docTitle: '보금자리론 자격 체크 | 소득 기준·집값·예상 한도 계산',
    description:
      '보금자리론 연소득 {{v:bogeumjari.incomeLimit.base}}(신혼 {{v:bogeumjari.incomeLimit.newlywed}}) 이하, 집값 {{v:bogeumjari.priceCap}} 이하 기준에 드는지와 예상 한도(최대 {{v:bogeumjari.maxLoan.firstHome}})를 확인해 보세요.',
  },
  {
    name: 'youth-bogeumjari',
    file: 'youth-bogeumjari/index.html',
    path: '/youth-bogeumjari/',
    title: '청년미래보금자리론 예비 체크{{t:youthBogeumjari}}',
    docTitle: '청년미래보금자리론 조건 예비 체크{{t:youthBogeumjari}} | 자격·출시일',
    description:
      '{{v:youthBogeumjari.launch}} 출시 예정인 청년미래보금자리론({{v:youthBogeumjari.priceCap}} 이하 아파트 외 주택)의 나이·소득·면적 조건을 발표·보도 기준으로 미리 확인해 보세요.<!-- @if-tentative:youthBogeumjari --> 기준은 잠정이에요.<!-- @end-if -->',
  },
  {
    name: 'about',
    file: 'about/index.html',
    path: '/about/',
    title: '사이트 소개',
    docTitle: '사이트 소개 | 전세대출·보금자리론 자격 체크',
    description: '공식 자료로 대출 기준을 정리해 미리 확인하게 돕는 사이트예요. 대출을 중개하거나 권유하지 않아요.',
  },
  {
    name: 'privacy',
    file: 'privacy/index.html',
    path: '/privacy/',
    title: '개인정보처리방침',
    docTitle: '개인정보처리방침 | 전세대출·보금자리론 자격 체크',
    description: '이 사이트는 개인정보를 받지 않고, 입력한 값을 저장하거나 보내지 않아요.',
  },
  {
    name: 'changelog',
    file: 'changelog/index.html',
    path: '/changelog/',
    title: '변경 이력',
    docTitle: '변경 이력 | 전세대출·보금자리론 자격 체크',
    description: '대출 기준 데이터와 판정 방법이 바뀐 날짜와 내용을 기록해요.',
  },
];
