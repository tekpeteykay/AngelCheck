/** A round number at or above the biggest value on a chart, which splits into two whole halves. */
export function ceiling(max: number) {
  if (max <= 4) return 4;
  const size = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 6, 8, 10].map((x) => x * size).find((x) => x >= max && x % 2 === 0) ?? 10 * size;
}
