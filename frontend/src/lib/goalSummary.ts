// Money above a goal's target does not count toward other goals, so the
// collected total is capped per goal and any excess is reported apart.
export function summarizeGoals(goals: { target_amount: number; current_amount: number }[]) {
  let target = 0, collected = 0, surplus = 0, pctSum = 0;
  for (const g of goals) {
    const goalTarget = Math.max(0, g.target_amount);
    const current = Math.max(0, g.current_amount);
    target += goalTarget;
    collected += Math.min(current, goalTarget);
    surplus += Math.max(0, current - goalTarget);
    pctSum += goalTarget > 0 ? Math.min(100, (current / goalTarget) * 100) : 0;
  }
  const averagePercentage = goals.length ? Math.round((pctSum / goals.length) * 10) / 10 : 0;
  return { target, collected, surplus, remaining: target - collected, averagePercentage };
}
