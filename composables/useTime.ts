import config from '../core/config.ts';

export interface LocalDate {
  year: number;
  month: number;
  day: number;
}

export interface LocalDateTime extends LocalDate {
  hour: number;
  minute: number;
  /** 0 is Sunday, like `Date#getDay()`. */
  weekday: number;
}

export const DAY = 24 * 60 * 60 * 1000;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatters = new Map<string, Intl.DateTimeFormat>();

const formatter = (timeZone: string) => {
  let format = formatters.get(timeZone);

  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      weekday: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });
    formatters.set(timeZone, format);
  }

  return format;
};

/** What the clock shows at `timestamp` in `timeZone`. */
export const localTime = (
  timestamp: number,
  timeZone = config.timezone
): LocalDateTime => {
  const parts = Object.fromEntries(
    formatter(timeZone)
      .formatToParts(timestamp)
      .map((part) => [part.type, part.value])
  );

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: WEEKDAYS.indexOf(parts.weekday ?? ''),
  };
};

/** The timestamp at which the clock in `timeZone` shows the given time. */
export const fromLocalTime = (
  {
    year,
    month,
    day,
    hour = 0,
    minute = 0,
  }: LocalDate & Partial<LocalDateTime>,
  timeZone = config.timezone
) => {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  let guess = wall;

  // The second round corrects the offset when the first guess crossed a DST change.
  for (let round = 0; round < 2; round++) {
    const shown = localTime(guess, timeZone);
    guess +=
      wall -
      Date.UTC(
        shown.year,
        shown.month - 1,
        shown.day,
        shown.hour,
        shown.minute
      );
  }

  return guess;
};

/** The calendar date `days` after `date`. */
export const addDays = (date: LocalDate, days: number): LocalDate => {
  const shifted = new Date(
    Date.UTC(date.year, date.month - 1, date.day) + days * DAY
  );

  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
};

export const dateKey = ({ year, month, day }: LocalDate) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
