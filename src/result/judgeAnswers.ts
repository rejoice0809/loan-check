import type { Rule, RulesData } from '../data/rules.ts';
import { judgeBogeumjari } from '../judge/bogeumjari.ts';
import { judgeJeonse1House } from '../judge/jeonse1house.ts';
import type { JudgeResult } from '../judge/types.ts';
import { judgeYouthBogeumjari } from '../judge/youthBogeumjari.ts';
import { toJeonse1HouseInput, toPurchaseInput, type Answers, type ProductKey } from '../wizard/questions.ts';

export interface SourceEntry {
  title: string;
  url: string;
  /** 그 출처의 기준일 (같은 출처를 쓴 규칙 중 가장 늦은 날) */
  asOf: string;
}

export interface AnswerJudgement {
  result: JudgeResult;
  /** 판정 함수가 읽은 규칙 */
  usedRules: Rule[];
  /** 읽은 규칙의 출처 (주소가 같으면 하나로) */
  sources: SourceEntry[];
}

/**
 * rules를 감싸서 판정 함수가 어떤 규칙을 읽었는지 기록합니다.
 * 판정 함수는 getRule → rules.find로 규칙을 찾으므로 find만 가로챕니다.
 */
export function trackRules(data: RulesData): { data: RulesData; used: () => Rule[] } {
  const used = new Map<string, Rule>();
  const list = [...data.rules];
  list.find = function <S extends Rule>(this: Rule[], predicate: (value: Rule, index: number, obj: Rule[]) => unknown): S | undefined {
    const found = Array.prototype.find.call(this, predicate) as S | undefined;
    if (found) used.set(found.id, found);
    return found;
  } as Rule[]['find'];
  return { data: { ...data, rules: list }, used: () => [...used.values()] };
}

export function sourcesOf(rules: Rule[]): SourceEntry[] {
  const byUrl = new Map<string, SourceEntry>();
  for (const r of rules) {
    const links = [{ title: r.sourceTitle, url: r.sourceUrl }, ...(r.moreSources ?? [])];
    for (const [i, link] of links.entries()) {
      const prev = byUrl.get(link.url);
      // 추가 출처의 날짜는 rules.json에 따로 없어서 대표 출처에만 기준일을 씀
      const asOf = i === 0 ? r.asOf : (prev?.asOf ?? '');
      if (!prev) byUrl.set(link.url, { title: link.title, url: link.url, asOf });
      else if (asOf > prev.asOf) prev.asOf = asOf;
    }
  }
  return [...byUrl.values()];
}

/** 답변으로 상품 판정을 하고, 사용한 규칙과 출처를 함께 돌려줍니다. */
export function judgeAnswers(product: ProductKey, answers: Answers, rules: RulesData): AnswerJudgement {
  const tracked = trackRules(rules);
  let result: JudgeResult;
  switch (product) {
    case 'jeonse1house':
      result = judgeJeonse1House(toJeonse1HouseInput(answers), tracked.data);
      break;
    case 'bogeumjari':
      result = judgeBogeumjari(toPurchaseInput(answers), tracked.data);
      break;
    case 'youthBogeumjari':
      result = judgeYouthBogeumjari(toPurchaseInput(answers), tracked.data);
      break;
  }
  const usedRules = tracked.used();
  return { result, usedRules, sources: sourcesOf(usedRules) };
}
