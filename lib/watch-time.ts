/** Keep short, successfully saved sessions visible instead of rounding to zero hours. */
export function watchTime(seconds: number) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  if (total < 60) return { value: total, unit: total === 1 ? 'second' : 'seconds' };
  if (total < 3600) return { value: Math.floor(total / 60), unit: total < 120 ? 'minute' : 'minutes' };
  return { value: Math.round(total / 36) / 100, unit: 'hours' };
}
