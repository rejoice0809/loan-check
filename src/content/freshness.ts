/** 기준일(rules.json의 asOf)이 오래됐는지 확인합니다. 빌드 때 경고만 내고 빌드는 멈추지 않습니다. */
export const STALE_DAYS = 30;

/** YYYY-MM-DD 날짜에서 오늘까지 지난 날 수 (한국 시간 기준 날짜로 셈) */
export function daysSince(asOf: string, now: Date = new Date()): number {
  const today = new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10); // KST 날짜
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${asOf}T00:00:00Z`);
  if (Number.isNaN(ms)) throw new Error(`기준일 형식 오류: ${asOf}`);
  return Math.round(ms / 86_400_000);
}

/** 기준일이 STALE_DAYS일보다 오래됐으면 경고 문장, 아니면 null */
export function staleWarning(asOf: string, now: Date = new Date(), maxDays = STALE_DAYS): string | null {
  const days = daysSince(asOf, now);
  if (days <= maxDays) return null;
  return (
    `rules.json 기준일(${asOf})이 ${days}일 지났어요(${maxDays}일 넘음). ` +
    `공식 발표를 다시 확인하고 UPDATE.md 절차대로 asOf를 고쳐 주세요.`
  );
}
