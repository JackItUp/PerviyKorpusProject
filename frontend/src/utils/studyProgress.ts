/** Percentage for a session, including the zero-answer state. */
export function percentage(count: number, total: number): number {
  return total > 0 ? Math.round((count / total) * 100) : 0;
}
