/** « 30 » si min = max, sinon « 30–45 ». */
export function intervalle(p: { min: number; max: number }): string {
  return p.min === p.max ? `${p.min}` : `${p.min}–${p.max}`;
}
