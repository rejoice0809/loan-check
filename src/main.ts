// 모든 페이지가 불러오는 진입점. 상품 페이지의 [data-wizard] 자리에 질문 화면과 결과 카드를 붙입니다.
import { productTentative } from './content/render.ts';
import { rules } from './data/rules.ts';
import { judgeAnswers } from './result/judgeAnswers.ts';
import { renderResultCard } from './result/resultCard.ts';
import { decodeAnswers, isComplete, shareUrl } from './result/share.ts';
import { screensFor, type Answers, type ProductKey } from './wizard/questions.ts';
import { mountWizard } from './wizard/wizard.ts';

const PRODUCTS: readonly ProductKey[] = ['jeonse1house', 'bogeumjari', 'youthBogeumjari'];

const root = document.querySelector<HTMLElement>('[data-wizard]');
const product = root?.dataset.wizard as ProductKey | undefined;

if (root && product && PRODUCTS.includes(product)) {
  const screens = screensFor(product, rules);
  const area = document.createElement('div');
  root.replaceChildren(area);

  // 결과 링크로 열었으면 링크의 답으로 바로 결과를 보여 줍니다.
  const fromLink = decodeAnswers(screens, location.search);
  const linkComplete = location.search !== '' && isComplete(screens, fromLink);

  const showResult = (answers: Answers) => {
    renderResultCard(area, {
      product,
      judgement: judgeAnswers(product, answers, rules),
      asOf: rules.asOf,
      productTentative: productTentative(rules, product),
      getShareUrl: () => shareUrl(location.href, screens, answers),
      // 링크로 열었던 답이 주소에 남지 않게 지움 (고친 뒤 새로고침하면 옛 답이 나오지 않게)
      onEdit: () => {
        clearQuery();
        wizard.backToLast();
      },
      onRestart: () => {
        clearQuery();
        wizard.restart();
      },
    });
  };

  const wizard = mountWizard(area, screens, {
    initialAnswers: location.search ? fromLink : undefined,
    onComplete: showResult,
  });

  if (linkComplete) showResult(fromLink);
}

function clearQuery(): void {
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
}
