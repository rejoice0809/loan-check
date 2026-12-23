// rules.json 기준일이 30일 넘게 지났는지 확인합니다. npm run check:asof (빌드 때도 같은 경고가 나옴)
import { readFileSync } from 'node:fs';
import { staleWarning } from '../src/content/freshness.ts';

const { asOf } = JSON.parse(readFileSync(new URL('../src/data/rules.json', import.meta.url), 'utf8')) as { asOf: string };
const warning = staleWarning(asOf);
console.log(warning ? `⚠ ${warning}` : `기준일 ${asOf}: 30일 이내예요.`);
