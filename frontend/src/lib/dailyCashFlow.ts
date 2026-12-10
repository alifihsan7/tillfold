export interface CashFlowDay {
  date: string;
  income: number;
  expense: number;
}

const DAY = 86_400_000;
function dateTime(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
}

// Keep calendar gaps visible: a quiet day must occupy the same space as a busy day.
export function cashFlowDays(items: CashFlowDay[], start: string, end: string): CashFlowDay[] {
  const first = dateTime(start), last = dateTime(end);
  const byDate = new Map(items.map((item) => [item.date, item]));
  if (!Number.isFinite(first) || !Number.isFinite(last) || last < first) return [...items].sort((a, b) => a.date.localeCompare(b.date));
  return Array.from({ length: Math.round((last - first) / DAY) + 1 }, (_, index) => {
    const date = new Date(first + index * DAY).toISOString().slice(0, 10);
    return byDate.get(date) ?? { date, income: 0, expense: 0 };
  });
}

export interface CashFlowRange { start: string; end: string; category?: string; account?: string; type: "expense" | "income" | "cash_flow"; }
