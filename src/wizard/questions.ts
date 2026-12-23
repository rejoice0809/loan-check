import { getRule, type RuleOption, type RulesData } from '../data/rules.ts';
import { formatManwon } from '../judge/format.ts';
import type { Jeonse1HouseInput, NonResidentException } from '../judge/jeonse1house.ts';
import type { PurchaseInput } from '../judge/types.ts';
import { withCommas } from './numberFormat.ts';

export type ProductKey = 'jeonse1house' | 'bogeumjari' | 'youthBogeumjari';

/** 답변: 선택형은 문자열, 숫자형은 숫자. 브라우저 메모리에만 있고 저장·전송하지 않습니다. */
export type Answers = Record<string, string | number | undefined>;

interface QuestionBase {
  id: string;
  label: string;
  help?: string;
  /** 이 질문을 보여 줄 조건 (없으면 항상) */
  when?: (a: Answers) => boolean;
}

export interface ChoiceQuestion extends QuestionBase {
  kind: 'choice';
  options: { value: string; label: string }[];
}

export interface NumberQuestion extends QuestionBase {
  kind: 'number';
  unit: '만원' | '세' | '㎡';
  min: number;
  max: number;
  /** 소수 입력 허용 (면적) */
  decimal?: boolean;
  placeholder?: string;
}

export type Question = ChoiceQuestion | NumberQuestion;

/** 한 화면 = 질문 1~2개 */
export interface Screen {
  questions: Question[];
}

const YES_NO = [
  { value: 'yes', label: '예' },
  { value: 'no', label: '아니오' },
];

const MAX_MANWON = 1_000_000; // 100억원

// ── 1주택자 전세대출 ────────────────────────────────────────────

/** 입력 항목 표에 있는 예외 4가지 (여신심사위원회 인정은 사용자가 미리 알 수 없어 묻지 않음) */
const ASKED_EXCEPTIONS: NonResidentException[] = [
  'legalResidenceDuty',
  'existingLeaseSuccession',
  'depositNotReturned',
  'shortExtensionForMoveOut',
];

const isOneHouse = (a: Answers) => a.houseCount === '1';
const ownsCapitalApt = (a: Answers) => isOneHouse(a) && a.ownedHouse === 'capitalApartment';
const rentedOutCapitalApt = (a: Answers) => ownsCapitalApt(a) && a.rentedOut === 'yes';
const nonResident = (a: Answers) => rentedOutCapitalApt(a) && a.everLived === 'no';

/** 규제지역 목록 안내 (rules.json의 regulatedAreas) */
export function regulatedHelp(rules: RulesData): string {
  const meta = rules.regulatedAreasMeta;
  if (rules.regulatedAreas.length === 0) {
    return '규제지역 목록은 확인 중이에요. 잘 모르면 은행이나 국토교통부 발표로 확인해 주세요.';
  }
  return `지금 규제지역(조정대상지역·투기과열지구, ${meta.asOf ?? '기준일 확인 중'} 기준): ${rules.regulatedAreas.join(', ')}`;
}

/** '수도권·규제지역'을 묻는 질문의 안내. 지금 규제지역은 모두 수도권 안이라 수도권 여부만 보면 돼요. */
export function capitalOrRegulatedHelp(rules: RulesData): string {
  if (rules.regulatedAreas.length === 0) return regulatedHelp(rules);
  return `수도권은 서울·인천·경기 전체예요. ${regulatedHelp(rules)}. 지금 규제지역은 모두 수도권 안에 있어요.`;
}

function jeonseScreens(rules: RulesData): Screen[] {
  const exceptionOptions = (getRule(rules, 'jeonse1house.nonResident.exceptions').value as RuleOption[])
    .filter((o) => ASKED_EXCEPTIONS.includes(o.code as NonResidentException))
    .map((o) => ({ value: o.code, label: o.label }));

  return [
    {
      questions: [
        {
          id: 'houseCount',
          kind: 'choice',
          label: '지금 가진 주택은 몇 채인가요?',
          help: '본인과 배우자가 가진 주택을 합쳐서 세어 주세요.',
          options: [
            { value: '0', label: '없음' },
            { value: '1', label: '1채' },
            { value: '2', label: '2채 이상' },
          ],
        },
      ],
    },
    {
      questions: [
        {
          id: 'ownedHouse',
          kind: 'choice',
          label: '가진 집은 어떤 집인가요?',
          help: capitalOrRegulatedHelp(rules),
          when: isOneHouse,
          options: [
            { value: 'capitalApartment', label: '수도권·규제지역 아파트' },
            { value: 'other', label: '그 외' },
          ],
        },
      ],
    },
    {
      questions: [
        {
          id: 'rentedOut',
          kind: 'choice',
          label: '그 집에 세를 놓았나요?',
          help: '부모·자녀 등 직계가족에게 빌려준 경우는 "아니오"를 골라 주세요.',
          when: ownsCapitalApt,
          options: YES_NO,
        },
      ],
    },
    {
      questions: [
        {
          id: 'everLived',
          kind: 'choice',
          label: '본인이나 배우자가 그 집에 살아 본 적이 있나요?',
          when: rentedOutCapitalApt,
          options: YES_NO,
        },
      ],
    },
    {
      questions: [
        {
          id: 'exception',
          kind: 'choice',
          label: '아래 중 해당하는 것이 있나요?',
          help: '비거주 1주택자도 예외에 해당하면 전세대출을 받을 수 있어요.',
          when: nonResident,
          options: [...exceptionOptions, { value: 'none', label: '해당 없음' }],
        },
      ],
    },
    {
      questions: [
        {
          id: 'loanType',
          kind: 'choice',
          label: '새로 받는 대출인가요, 만기연장인가요?',
          when: isOneHouse,
          options: [
            { value: 'new', label: '신규 대출' },
            { value: 'renewal', label: '만기연장' },
          ],
        },
      ],
    },
    {
      questions: [
        {
          id: 'jeonseRegion',
          kind: 'choice',
          label: '전셋집은 어디에 있나요?',
          help: capitalOrRegulatedHelp(rules),
          when: (a) => isOneHouse(a) && !nonResident(a),
          options: [
            { value: 'capital', label: '수도권·규제지역' },
            { value: 'other', label: '그 외 지역' },
          ],
        },
        {
          id: 'loanAmount',
          kind: 'number',
          label: '전세대출은 얼마를 받고 싶나요?',
          help: '만원 단위로 적어 주세요. 예: 2억원 = 20,000',
          unit: '만원',
          min: 1,
          max: MAX_MANWON,
          placeholder: '20,000',
          when: (a) => isOneHouse(a) && !nonResident(a),
        },
      ],
    },
  ];
}

// ── 보금자리론·청년미래보금자리론 공통 질문 ───────────────────────

const notApartment = (a: Answers) => a.houseType !== 'apartment';

const q = {
  age: {
    id: 'age',
    kind: 'number',
    label: '만 나이를 알려 주세요.',
    unit: '세',
    min: 0,
    max: 120,
    placeholder: '30',
  },
  marital: {
    id: 'marital',
    kind: 'choice',
    label: '혼인 상태를 골라 주세요.',
    options: [
      { value: 'single', label: '미혼' },
      { value: 'newlywed', label: '신혼 (혼인신고 7년 이내·결혼 예정)' },
      { value: 'married', label: '기혼 (혼인 7년 초과)' },
    ],
  },
  minorChildren: {
    id: 'minorChildren',
    kind: 'choice',
    label: '미성년 자녀는 몇 명인가요?',
    options: [
      { value: '0', label: '없음' },
      { value: '1', label: '1명' },
      { value: '2', label: '2명 이상' },
    ],
  },
  incomeSelf: {
    id: 'incomeSelf',
    kind: 'number',
    label: '본인 연소득',
    help: '세전 연소득을 만원 단위로 적어 주세요. 예: 5천만원 = 5,000',
    unit: '만원',
    min: 0,
    max: MAX_MANWON,
    placeholder: '5,000',
  },
  incomeSpouse: {
    id: 'incomeSpouse',
    kind: 'number',
    label: '배우자 연소득',
    help: '소득이 없으면 0을 적어 주세요.',
    unit: '만원',
    min: 0,
    max: MAX_MANWON,
    placeholder: '0',
    when: (a: Answers) => a.marital !== undefined && a.marital !== 'single',
  },
  houseCount: {
    id: 'houseCount',
    kind: 'choice',
    label: '사려는 집 말고 지금 가진 주택은 몇 채인가요?',
    help: '본인과 배우자가 가진 주택을 합쳐서 세어 주세요.',
    options: [
      { value: '0', label: '없음' },
      { value: '1', label: '1채' },
      { value: '2', label: '2채 이상' },
    ],
  },
  firstHome: {
    id: 'firstHome',
    kind: 'choice',
    label: '본인과 배우자 모두 집을 가져 본 적이 없나요? (생애최초)',
    when: (a: Answers) => a.houseCount === '0',
    options: [
      { value: 'yes', label: '예, 처음 사요' },
      { value: 'no', label: '아니오, 가진 적 있어요' },
    ],
  },
  price: {
    id: 'price',
    kind: 'number',
    label: '사려는 집 가격',
    help: '만원 단위로 적어 주세요. 예: 3억원 = 30,000',
    unit: '만원',
    min: 1,
    max: MAX_MANWON,
    placeholder: '30,000',
  },
  houseType: {
    id: 'houseType',
    kind: 'choice',
    label: '사려는 집 유형',
    options: [
      { value: 'apartment', label: '아파트' },
      { value: 'nonApartment', label: '아파트 외 주택 (빌라·다세대·단독 등)' },
      { value: 'officetel', label: '오피스텔' },
    ],
  },
  area: {
    id: 'area',
    kind: 'number',
    label: '사려는 집 전용면적',
    help: '등기부나 매물 정보의 전용면적(㎡)을 적어 주세요.',
    unit: '㎡',
    min: 1,
    max: 1000,
    decimal: true,
    placeholder: '59',
  },
} satisfies Record<string, Question>;

function bogeumjariScreens(rules: RulesData): Screen[] {
  return [
    { questions: [q.age] },
    { questions: [q.marital, q.minorChildren] },
    { questions: [q.incomeSelf, q.incomeSpouse] },
    { questions: [q.houseCount] },
    { questions: [q.firstHome] },
    { questions: [q.price, q.houseType] },
    {
      questions: [
        {
          id: 'regulated',
          kind: 'choice',
          label: '사려는 집이 규제지역에 있나요?',
          help: regulatedHelp(rules),
          options: YES_NO,
        },
      ],
    },
  ];
}

/** 청년미래는 아파트면 바로 결과(대상 아님)라서 집 유형을 먼저 묻습니다. */
function youthScreens(): Screen[] {
  const unlessApt = <T extends Question>(question: T): T => ({
    ...question,
    when: (a: Answers) => notApartment(a) && (question.when?.(a) ?? true),
  });
  return [
    { questions: [{ ...q.houseType, help: '청년미래보금자리론은 아파트 외 주택이 대상이에요.' }] },
    { questions: [unlessApt(q.price), unlessApt(q.area)] },
    { questions: [unlessApt(q.age)] },
    { questions: [unlessApt(q.marital)] },
    { questions: [unlessApt(q.incomeSelf), unlessApt(q.incomeSpouse)] },
    { questions: [unlessApt(q.houseCount)] },
    { questions: [unlessApt(q.firstHome)] },
  ];
}

export function screensFor(product: ProductKey, rules: RulesData): Screen[] {
  switch (product) {
    case 'jeonse1house':
      return jeonseScreens(rules);
    case 'bogeumjari':
      return bogeumjariScreens(rules);
    case 'youthBogeumjari':
      return youthScreens();
  }
}

// ── 화면 흐름 ───────────────────────────────────────────────

export function isVisible(question: Question, answers: Answers): boolean {
  return question.when ? question.when(answers) : true;
}

/** 지금 답변 기준으로 보여 줄 화면들 (보이는 질문이 하나도 없는 화면은 건너뜀) */
export function visibleScreens(screens: Screen[], answers: Answers): Screen[] {
  return screens
    .map((s) => ({ questions: s.questions.filter((qq) => isVisible(qq, answers)) }))
    .filter((s) => s.questions.length > 0);
}

/** 숨겨진 질문의 답(이전에 골랐다가 앞 답을 바꿔 필요 없어진 답)을 뺀 답변 */
export function visibleAnswers(screens: Screen[], answers: Answers): Answers {
  const out: Answers = {};
  for (const s of visibleScreens(screens, answers)) {
    for (const question of s.questions) {
      if (answers[question.id] !== undefined) out[question.id] = answers[question.id];
    }
  }
  return out;
}

/** 질문 하나의 답이 올바른지. 문제가 있으면 안내 문구, 없으면 null */
export function validateAnswer(question: Question, value: Answers[string]): string | null {
  if (question.kind === 'choice') {
    return typeof value === 'string' && question.options.some((o) => o.value === value)
      ? null
      : '하나를 골라 주세요.';
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return '숫자를 적어 주세요.';
  if (value < question.min || value > question.max) {
    return `${withCommas(question.min)}~${withCommas(question.max)}${question.unit} 사이로 적어 주세요.`;
  }
  return null;
}

/** 화면의 모든 질문이 올바르게 답해졌는지. 첫 번째 문제를 돌려줍니다. */
export function validateScreen(screen: Screen, answers: Answers): { questionId: string; message: string } | null {
  for (const question of screen.questions) {
    const message = validateAnswer(question, answers[question.id]);
    if (message) return { questionId: question.id, message };
  }
  return null;
}

/** 답을 사람이 읽는 글로. 예: 30000만원 → '30,000만원 (3억원)' */
export function answerText(question: Question, value: Answers[string]): string {
  if (value === undefined) return '-';
  if (question.kind === 'choice') return question.options.find((o) => o.value === value)?.label ?? String(value);
  if (question.unit === '만원' && typeof value === 'number') return `${withCommas(value)}만원 (${formatManwon(value)})`;
  return `${value}${question.unit}`;
}

// ── 판정 함수 입력으로 바꾸기 ────────────────────────────────────

const num = (v: Answers[string], fallback = 0) => (typeof v === 'number' ? v : fallback);
const count = (v: Answers[string]) => (v === '1' ? 1 : v === '2' ? 2 : 0) as 0 | 1 | 2;

/** 답변 → judgeJeonse1House 입력. 묻지 않은 항목은 결과에 영향 없는 값으로 채웁니다. */
export function toJeonse1HouseInput(answers: Answers): Jeonse1HouseInput {
  const exception = answers.exception;
  return {
    houseCount: count(answers.houseCount),
    ownedHouse: answers.ownedHouse === 'capitalApartment' ? 'capitalApartment' : 'other',
    rentedOut: answers.rentedOut === 'yes',
    everLived: answers.everLived !== 'no',
    exception:
      typeof exception === 'string' && exception !== 'none' ? (exception as NonResidentException) : null,
    jeonseRegion: answers.jeonseRegion === 'capital' ? 'capital' : 'other',
    loanAmount: num(answers.loanAmount),
    loanType: answers.loanType === 'renewal' ? 'renewal' : 'new',
  };
}

/** 답변 → judgeBogeumjari / judgeYouthBogeumjari 입력 */
export function toPurchaseInput(answers: Answers): PurchaseInput {
  const marital =
    answers.marital === 'newlywed' || answers.marital === 'married' ? answers.marital : 'single';
  const houseType =
    answers.houseType === 'apartment' || answers.houseType === 'officetel' ? answers.houseType : 'nonApartment';
  const houseCount = count(answers.houseCount);
  return {
    age: num(answers.age),
    marital,
    minorChildren: count(answers.minorChildren),
    incomeSelf: num(answers.incomeSelf),
    incomeSpouse: marital === 'single' ? 0 : num(answers.incomeSpouse),
    houseCount,
    firstHome: houseCount === 0 && answers.firstHome === 'yes',
    price: num(answers.price),
    houseType,
    area: num(answers.area),
    regulated: answers.regulated === 'yes',
  };
}
