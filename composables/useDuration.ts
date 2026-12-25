const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

const UNITS: Record<string, number> = {
  w: WEEK,
  d: DAY,
  h: HOUR,
  m: MINUTE,
  s: SECOND,
};

// Long forms first so "30minutes" isn't matched as "30m" + "inutes".
const UNIT = 'weeks?|w|days?|d|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s';
const VALID = new RegExp(`^(?:\\d+(?:${UNIT}))+$`);
const TOKEN = new RegExp(`(\\d+)(${UNIT})`, 'g');

/**
 * Parses durations like `10m`, `1h30m`, `2 days` or `1 week 3 days`
 * into milliseconds. Returns `null` for anything it doesn't understand.
 */
export const parseDuration = (input: string): number | null => {
  const normalized = input.toLowerCase().replace(/[\s,]+|and/g, '');

  if (!VALID.test(normalized)) return null;

  let total = 0;

  for (const [, amount = '0', unit = ''] of normalized.matchAll(TOKEN)) {
    total += Number(amount) * (UNITS[unit.charAt(0)] ?? 0);
  }

  return total > 0 ? total : null;
};

export const formatDuration = (ms: number): string => {
  const parts: string[] = [];
  let rest = Math.max(0, Math.round(ms / SECOND) * SECOND);

  for (const [unit, size] of Object.entries(UNITS)) {
    if (unit === 'w') continue;

    const amount = Math.floor(rest / size);
    rest -= amount * size;

    if (amount > 0) parts.push(`${amount}${unit}`);
  }

  return parts.join(' ') || '0s';
};
