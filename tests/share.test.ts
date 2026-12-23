import { describe, expect, it } from 'vitest';
import { rules } from '../src/data/rules.ts';
import { judgeAnswers, sourcesOf, trackRules } from '../src/result/judgeAnswers.ts';
import { decodeAnswers, encodeAnswers, isComplete, shareUrl } from '../src/result/share.ts';
import { screensFor, type Answers, type ProductKey } from '../src/wizard/questions.ts';

/** 상품별로 판정 표의 여러 줄에 걸리는 완성된 답변 */
const cases: [ProductKey, Answers][] = [
  ['jeonse1house', { houseCount: '0' }],
  ['jeonse1house', { houseCount: '2' }],
  ['jeonse1house', { houseCount: '1', ownedHouse: 'capitalApartment', rentedOut: 'yes', everLived: 'no', exception: 'none', loanType: 'new' }],
  ['jeonse1house', { houseCount: '1', ownedHouse: 'capitalApartment', rentedOut: 'yes', everLived: 'no', exception: 'shortExtensionForMoveOut', loanType: 'renewal' }],
  ['jeonse1house', { houseCount: '1', ownedHouse: 'other', loanType: 'renewal', jeonseRegion: 'capital', loanAmount: 33333 }],
  ['jeonse1house', { houseCount: '1', ownedHouse: 'other', loanType: 'new', jeonseRegion: 'other', loanAmount: 25000 }],
  ['bogeumjari', { age: 31, marital: 'newlywed', minorChildren: '1', incomeSelf: 6500, incomeSpouse: 4000, houseCount: '0', firstHome: 'yes', price: 59000, houseType: 'apartment', regulated: 'yes' }],
  ['bogeumjari', { age: 45, marital: 'married', minorChildren: '2', incomeSelf: 9000, incomeSpouse: 1500, houseCount: '1', price: 52000, houseType: 'nonApartment', regulated: 'no' }],
  ['bogeumjari', { age: 18, marital: 'single', minorChildren: '0', incomeSelf: 2000, houseCount: '0', firstHome: 'yes', price: 20000, houseType: 'officetel', regulated: 'no' }],
  ['youthBogeumjari', { houseType: 'apartment' }],
  ['youthBogeumjari', { houseType: 'nonApartment', price: 38000, area: 84.99, age: 39, marital: 'newlywed', incomeSelf: 8000, incomeSpouse: 6000, houseCount: '0', firstHome: 'yes' }],
  ['youthBogeumjari', { houseType: 'officetel', price: 25000, area: 40.5, age: 27, marital: 'single', incomeSelf: 4200, houseCount: '0', firstHome: 'yes' }],
];

describe('결과 링크', () => {
  it.each(cases)('%s: 링크로 다시 열어도 답과 결과가 같다 (%#)', (product, answers) => {
    const screens = screensFor(product, rules);
    expect(isComplete(screens, answers)).toBe(true);
    const url = shareUrl('https://loan.rejoice.kr/x/', screens, answers);
    const reopened = decodeAnswers(screens, new URL(url).search);
    expect(reopened).toEqual(answers);
    expect(judgeAnswers(product, reopened, rules)).toEqual(judgeAnswers(product, answers, rules));
  });

  it('질문 순서대로, 숨겨진 질문의 답은 빼고 만든다', () => {
    const screens = screensFor('jeonse1house', rules);
    const answers: Answers = { loanAmount: 30000, houseCount: '1', ownedHouse: 'other', rentedOut: 'yes', loanType: 'new', jeonseRegion: 'capital' };
    expect(encodeAnswers(screens, answers)).toBe('houseCount=1&ownedHouse=other&loanType=new&jeonseRegion=capital&loanAmount=30000');
  });

  it('주소의 해시는 버리고, 원래 쿼리는 답으로 바꾼다', () => {
    const screens = screensFor('youthBogeumjari', rules);
    expect(shareUrl('https://loan.rejoice.kr/youth-bogeumjari/?old=1#top', screens, { houseType: 'apartment' })).toBe(
      'https://loan.rejoice.kr/youth-bogeumjari/?houseType=apartment',
    );
  });

  it('질문에 없는 이름, 선택지에 없는 값, 숫자가 아닌 값은 버린다', () => {
    const screens = screensFor('bogeumjari', rules);
    const answers = decodeAnswers(screens, '?age=abc&marital=widowed&price=-5&houseType=apartment&evil=%3Cscript%3E&incomeSelf=5000.5');
    expect(answers).toEqual({ houseType: 'apartment', incomeSelf: 5000.5 });
  });

  it('답이 모자란 링크는 완성되지 않은 것으로 본다', () => {
    const screens = screensFor('bogeumjari', rules);
    expect(isComplete(screens, decodeAnswers(screens, '?age=30'))).toBe(false);
    expect(isComplete(screens, {})).toBe(false);
  });
});

describe('사용한 규칙과 출처', () => {
  it('판정 함수가 읽은 규칙을 기록한다', () => {
    const { result, usedRules } = judgeAnswers('jeonse1house', cases[4][1], rules);
    expect(result.row).toBe(5);
    const ids = usedRules.map((r) => r.id);
    expect(ids).toContain('jeonse1house.guaranteeRatio.capital');
    expect(ids).not.toContain('jeonse1house.guaranteeRatio.other');
    expect(ids.every((id) => id.startsWith('jeonse1house.'))).toBe(true);
  });

  it('1주택자 전세 결과의 출처에 정책브리핑과 금융위 보도자료가 있다', () => {
    const { sources } = judgeAnswers('jeonse1house', cases[4][1], rules);
    const urls = sources.map((s) => s.url);
    expect(urls).toContain('https://www.korea.kr/multi/visualNewsView.do?newsId=148970085');
    expect(urls).toContain('https://fsc.go.kr/no010101/87517');
  });

  it('보금자리론 결과의 출처는 HF 상품 안내 하나로 합친다', () => {
    const { sources } = judgeAnswers('bogeumjari', cases[6][1], rules);
    expect(sources).toEqual([{ title: 'HF 보금자리론 상품 안내 (보금자리론 → 신청 대상 탭)', url: 'https://bank.hf.go.kr/IBMN01M002', asOf: '2026-12-23' }]);
  });

  it('출처마다 기준일이 있고, 같은 출처는 가장 늦은 기준일을 쓴다', () => {
    const { sources } = judgeAnswers('youthBogeumjari', cases[10][1], rules);
    for (const s of sources.filter((x) => !x.url.includes('po010101'))) expect(s.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const merged = sourcesOf([
      { ...rules.rules[0], asOf: '2026-01-01' },
      { ...rules.rules[0], id: 'x', asOf: '2026-05-05' },
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].asOf).toBe('2026-05-05');
  });

  it('trackRules는 원래 rules를 바꾸지 않는다', () => {
    const before = JSON.stringify(rules);
    const tracked = trackRules(rules);
    tracked.data.rules.find((r) => r.id === 'bogeumjari.dti');
    expect(tracked.used().map((r) => r.id)).toEqual(['bogeumjari.dti']);
    expect(JSON.stringify(rules)).toBe(before);
    expect(rules.rules.find).toBe(Array.prototype.find);
  });
});
