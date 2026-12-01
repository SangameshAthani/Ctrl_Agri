const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

export type DasResult =
  | { status: 'valid'; das: number }
  | { status: 'not-yet-sown'; daysUntilSowing: number; message: string }
  | { status: 'invalid'; message: string };

function parseUtcDate(isoDate: string): number | null {
  if (!ISO_DATE_RE.test(isoDate)) return null;
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysIsoDate(isoDate: string, days: number): string | null {
  const utc = parseUtcDate(isoDate);
  if (utc === null) return null;
  const next = new Date(utc + days * MS_PER_DAY);
  const year = next.getUTCFullYear();
  const month = String(next.getUTCMonth() + 1).padStart(2, '0');
  const day = String(next.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateDaysAfterSowing(
  sowingDate: string | undefined | null,
  visitDate: string = getTodayIsoDate(),
): DasResult {
  if (!sowingDate) {
    return {
      status: 'invalid',
      message: 'Sowing or transplanting date is missing.',
    };
  }

  const sowingUtc = parseUtcDate(sowingDate);
  if (sowingUtc === null) {
    return {
      status: 'invalid',
      message: 'Sowing or transplanting date is not a valid calendar date.',
    };
  }

  const visitUtc = parseUtcDate(visitDate);
  if (visitUtc === null) {
    return {
      status: 'invalid',
      message: 'Selected visit date is not a valid calendar date.',
    };
  }

  const diffDays = Math.round((visitUtc - sowingUtc) / MS_PER_DAY);

  if (diffDays < 0) {
    const daysUntilSowing = Math.abs(diffDays);
    return {
      status: 'not-yet-sown',
      daysUntilSowing,
      message: `Sowing date is ${daysUntilSowing} day${daysUntilSowing === 1 ? '' : 's'} after the selected visit date.`,
    };
  }

  return { status: 'valid', das: diffDays };
}
