import type { Answers, Screen } from '../wizard/questions.ts';
import { validateScreen, visibleAnswers, visibleScreens } from '../wizard/questions.ts';

/** 답변을 URL 쿼리 문자열로 (보이는 질문의 답만, 질문 순서대로) */
export function encodeAnswers(screens: Screen[], answers: Answers): string {
  const params = new URLSearchParams();
  const kept = visibleAnswers(screens, answers);
  for (const s of screens) {
    for (const q of s.questions) {
      const v = kept[q.id];
      if (v !== undefined) params.set(q.id, String(v));
    }
  }
  return params.toString();
}

/**
 * URL 쿼리를 답변으로. 질문에 없는 이름, 선택지에 없는 값, 숫자가 아닌 값은 버립니다.
 */
export function decodeAnswers(screens: Screen[], search: string): Answers {
  const params = new URLSearchParams(search);
  const answers: Answers = {};
  for (const s of screens) {
    for (const q of s.questions) {
      const raw = params.get(q.id);
      if (raw === null) continue;
      if (q.kind === 'choice') {
        if (q.options.some((o) => o.value === raw)) answers[q.id] = raw;
      } else if (/^\d+(\.\d+)?$/.test(raw)) {
        answers[q.id] = Number(raw);
      }
    }
  }
  return answers;
}

/** 보이는 질문이 모두 올바르게 답해졌는지 (링크로 바로 결과를 보여 줄 수 있는지) */
export function isComplete(screens: Screen[], answers: Answers): boolean {
  return visibleScreens(screens, answers).every((s) => validateScreen(s, answers) === null);
}

/** 결과 링크: 지금 페이지 주소 + 답변 쿼리 (해시 제외) */
export function shareUrl(pageUrl: string, screens: Screen[], answers: Answers): string {
  const url = new URL(pageUrl);
  url.search = encodeAnswers(screens, answers);
  url.hash = '';
  return url.toString();
}
