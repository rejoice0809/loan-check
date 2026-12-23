// 모든 페이지가 불러오는 진입점. 상품 페이지의 [data-wizard] 자리에 질문 화면을 붙입니다.
import { rules } from './data/rules.ts';
import { screensFor, type ProductKey } from './wizard/questions.ts';
import { mountWizard, renderSummary } from './wizard/wizard.ts';

const PRODUCTS: readonly ProductKey[] = ['jeonse1house', 'bogeumjari', 'youthBogeumjari'];

const root = document.querySelector<HTMLElement>('[data-wizard]');
const product = root?.dataset.wizard as ProductKey | undefined;

if (root && product && PRODUCTS.includes(product)) {
  const area = document.createElement('div');
  root.replaceChildren(area);
  const wizard = mountWizard(area, screensFor(product, rules), {
    // 6단계에서 결과 카드로 바뀝니다.
    onComplete: (answers, screens) => renderSummary(area, screens, answers, () => wizard.backToLast()),
  });
}
