// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

/** 상품 페이지 자리 [data-wizard]를 만들고 main.ts를 새로 불러옵니다. */
async function boot(url: string) {
  (window as unknown as { happyDOM: { setURL: (u: string) => void } }).happyDOM.setURL(url);
  document.body.innerHTML = '<section class="wizard-slot" data-wizard="youthBogeumjari"></section>';
  vi.resetModules();
  await import('../src/main.ts');
}

const button = (text: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === text) as HTMLButtonElement;

// 청년미래: 아파트를 고르면 질문 1개로 끝나는 완전한 답
const LINK = 'https://loan.rejoice.kr/youth-bogeumjari/?houseType=apartment';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('main.ts: 결과 링크로 열었을 때', () => {
  it('링크의 답으로 바로 결과 카드를 보여 준다', async () => {
    await boot(LINK);
    expect(document.querySelector('.result-card')).not.toBeNull();
  });

  it("'답 고치기'를 누르면 주소에서 옛 답을 지운다 (새로고침해도 옛 결과가 안 나옴)", async () => {
    await boot(LINK);
    button('답 고치기').click();
    expect(location.search).toBe('');
    expect(location.pathname).toBe('/youth-bogeumjari/');
    expect(document.querySelector('.wizard-screen')).not.toBeNull();
  });

  it("'다시 하기'를 누르면 주소에서 답을 지운다", async () => {
    await boot(LINK);
    button('다시 하기').click();
    expect(location.search).toBe('');
  });

  it('답이 없는 주소는 질문 화면으로 시작한다', async () => {
    await boot('https://loan.rejoice.kr/youth-bogeumjari/');
    expect(document.querySelector('.result-card')).toBeNull();
    expect(document.querySelector('.wizard-screen')).not.toBeNull();
  });
});
