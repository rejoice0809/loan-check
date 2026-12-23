# 전세대출·보금자리론 자격 체크

1주택자 전세대출 1월 변경, 보금자리론, 청년미래보금자리론(잠정) 자격을 미리 확인하는 정적 웹사이트입니다.
공개 예정 주소: https://loan.rejoice.kr

- Vite + TypeScript (프레임워크 없음), 여러 페이지 빌드
- 테스트: Vitest
- 입력값은 브라우저 안에서만 계산하고 저장·전송하지 않습니다.

## 실행 방법

Node.js 22.12 이상이 필요합니다(Vitest 요구 사항).

```bash
npm install        # 처음 한 번
npm run dev        # 개발 서버 (http://localhost:5173)
npm test           # 테스트 한 번 실행
npm run test:watch # 파일이 바뀔 때마다 테스트
npm run build      # 타입 검사 후 dist/에 빌드
npm run preview    # 빌드 결과 미리 보기
```

## 페이지

| 주소 | 파일 | 내용 |
| --- | --- | --- |
| `/` | `index.html` | 첫 화면 |
| `/jeonse-1house/` | `jeonse-1house/index.html` | 1주택자 전세대출 1월 변경 체크 |
| `/bogeumjari/` | `bogeumjari/index.html` | 보금자리론 자격 체크 |
| `/youth-bogeumjari/` | `youth-bogeumjari/index.html` | 청년미래보금자리론 예비 체크 (잠정) |
| `/about/` | `about/index.html` | 사이트 소개 |
| `/privacy/` | `privacy/index.html` | 개인정보처리방침 |
| `/changelog/` | `changelog/index.html` | 변경 이력 |
| (없는 주소) | `404.html` | 페이지를 찾을 수 없어요 (noindex, sitemap 제외, vite.config.ts에서 따로 빌드) |

페이지를 추가하려면 HTML 파일을 만들고 `pages.config.ts`에 한 줄을 넣으면 빌드 입력과 테스트에 함께 반영됩니다.

## 공통 헤더·푸터

각 HTML의 `<!-- @header -->`, `<!-- @footer -->` 자리에 `src/partials/header.html`, `src/partials/footer.html`이 들어갑니다(`src/partials.ts`의 Vite 플러그인).
빌드된 HTML에 그대로 들어가므로 자바스크립트 없이도 보이고, 현재 페이지 링크에는 `aria-current="page"`가 붙습니다.

## 폴더 구조

```
pages.config.ts     페이지 목록과 페이지별 검색 제목·설명 (빌드 입력·SEO·sitemap·테스트 공용)
site.config.ts      사이트 주소(https://loan.rejoice.kr)와 공유 이미지 설정 — 주소는 여기 한 곳에서만
vite.config.ts      Vite·Vitest 설정
src/styles.css      모바일 우선 공통 CSS
src/main.ts         모든 페이지의 스크립트 진입점
src/data/rules.json 판정 기준 데이터 (값·기준일·출처·상태)
src/data/rules.ts   기준 데이터 타입과 도우미(getRule, getNumber, validateRules)
src/judge/          판정 함수 (순수 함수, 입력과 rules를 받아 결과를 돌려줌)
src/wizard/         단계형 질문 화면 (questions.ts: 질문·흐름, wizard.ts: 화면)
src/content/render.ts 본문 자리표시를 rules.json 값으로 바꿈 (빌드 때)
src/result/         결과 카드, 결과 링크(답을 URL 쿼리로), 사용한 규칙의 출처, 면책 문구
public/             그대로 복사되는 파일 (favicon.svg, og.png)
scripts/og-image.html 공유 이미지 원본
src/partials/       공통 헤더·푸터 HTML
src/partials.ts     헤더·푸터를 넣는 Vite 플러그인
tests/              Vitest 테스트 (wizard.test.ts는 happy-dom으로 화면을 눌러 봄)
```

## 기준 데이터 (src/data/rules.json)

판정 기준은 이 파일 한 곳에만 둡니다. 규칙마다 `id`, `value`, `unit`, `asOf`(기준일), `sourceUrl`, `status`, `description`을 적습니다.

- 금액 단위는 만원, 비율은 %, 비율 차이는 %p입니다.
- `status`: `확정`(공식 원문 확인) / `잠정`(발표됐지만 세부 미정, 또는 보도로만 확인) / `미확인`(확인 못 함·최신 여부 모름)
- 기준이 바뀌면 값·기준일·출처·상태를 고치고 `npm test`를 돌립니다. `tests/rules.test.ts`가 기준일·출처 누락과 상태를 검사하므로, 상태를 바꿀 때는 테스트의 기대값도 함께 고칩니다.
- `regulatedAreas`(규제지역 목록)는 조정대상지역·투기과열지구입니다. 국토부가 반기마다 유지 여부를 발표하니, 발표가 나오면 목록과 `regulatedAreasMeta`의 기준일·출처를 고칩니다.

## 본문 숫자는 rules.json에서

페이지 HTML에 숫자를 직접 쓰지 말고 자리표시를 씁니다. 빌드 때 rules.json 값으로 바뀌어 HTML에 들어가므로 자바스크립트 없이도 보입니다.

| 자리표시 | 결과 예 |
| --- | --- |
| `{{v:bogeumjari.priceCap}}` | 6억원 |
| `{{s:youthBogeumjari.maxAge}}` | (잠정) — 확정이면 아무것도 안 나옴 |
| `{{d:규칙id}}` | 그 규칙의 기준일 |
| `{{asOf}}` | 사이트 기준일 |
| `{{options:규칙id}}` | 선택지 목록 |
| `<!-- @rules-table:bogeumjari -->` | 상품 기준 표 |
| `<!-- @sources:bogeumjari -->` | 상품 출처 목록 |

없는 규칙 id를 쓰면 빌드가 멈춥니다.

## SEO

빌드하면 페이지마다 title·description·canonical·Open Graph 태그가 들어가고(`<!-- @seo -->` 자리, `src/content/seo.ts`), 상품 페이지에는 화면의 FAQ를 그대로 읽은 FAQPage 구조화 데이터(JSON-LD)가 들어갑니다. `dist/`에 `sitemap.xml`과 `robots.txt`도 만들어집니다(lastmod는 rules.json 기준일).

- 주소를 바꾸려면 `site.config.ts`의 `url`만 고칩니다.
- 페이지 제목·설명은 `pages.config.ts`에서 고치며 `{{v:규칙id}}` 자리표시를 쓸 수 있습니다.

### OG 이미지 다시 만들기

`scripts/og-image.html`을 크롬·엣지에서 열고 개발자도구로 화면 크기를 1200×630으로 맞춘 뒤 캡처해 `public/og.png`로 저장합니다. (`tests/seo.test.ts`가 크기를 검사합니다.)

## 검색 등록 (구글·네이버)

소유 확인은 메타 태그 방식입니다. 받은 코드를 `site.config.ts`의 `verification.google`, `verification.naver`에 넣고 푸시하면 첫 화면에 태그가 들어갑니다. 등록 뒤 두 곳 모두 사이트맵 `https://loan.rejoice.kr/sitemap.xml`을 제출합니다. 소유 확인이 끝난 뒤에도 태그는 지우지 않습니다(지우면 확인이 풀릴 수 있음).

## 광고 (Google AdSense)

광고 설정은 `site.config.ts`의 `ads` 한 곳입니다. 상품 페이지에는 `<!-- @ad:content -->`(본문 중간)와 `<!-- @ad:beforeFaq -->`(자주 묻는 질문 바로 앞) 두 자리가 있습니다.

- `adsEnabled: false`(지금): 자리표시를 지우기만 해서 광고 스크립트·빈 자리가 HTML에 전혀 없습니다.
- 켤 때(AdSense 승인 뒤): `client`에 게시자 ID(`ca-pub-…`), `slots`에 자리별 광고 단위 ID를 넣고 `adsEnabled: true`. 값이 비었거나 형식이 틀리면 빌드가 멈춥니다.
- 켜기 전에 개인정보처리방침의 '광고와 방문 분석 쿠키'를 고치고, `rejoice.kr/ads.txt`(루트 도메인)를 확인합니다.
- 광고는 결과 버튼 바로 옆에 두지 않고, 자리마다 '광고' 표시가 붙습니다.

## 기준 업데이트

기준이 바뀌면 [UPDATE.md](UPDATE.md) 절차대로 고칩니다. `rules.json` 기준일이 30일 넘게 지나면 빌드 때 경고가 나오고, `npm run check:asof`로 따로 확인할 수 있습니다.

## 배포

`main`에 푸시하면 `.github/workflows/deploy.yml`이 테스트·빌드 후 GitHub Pages에 올립니다.
사용자 도메인 `loan.rejoice.kr`은 저장소 Settings → Pages의 Custom domain에 설정돼 있고,
DNS에는 `loan` CNAME → `rejoice0809.github.io`를 넣습니다.
