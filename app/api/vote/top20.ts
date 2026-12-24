// Project the private five-tier totals onto a single, public annual ranking.
export function annualTop(
  titleCount: number,
  rows: { id: string; tier: number; n: number }[],
) {
  return rows
    .filter(r => r.tier === 0 && r.n > 0 && Number(r.id) >= 1 && Number(r.id) <= titleCount)
    .map(({ id, n }) => ({ id: Number(id), n }))
    .sort((a, b) => b.n - a.n || a.id - b.id)
    .slice(0, 20);
}
