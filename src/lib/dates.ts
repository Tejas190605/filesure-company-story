import type { DateFormatDetected } from './types.ts';

export interface ParsedDateResult {
  normalized: string | null; // YYYY-MM-DD
  format: DateFormatDetected;
  error: string | null;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_SLASH_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const FY_RE = /^(\d{4})-(\d{2})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1800 || year > 2200) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > daysInMonth(year, month)) return false;
  return true;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Strictly parses only YYYY-MM-DD and DD/MM/YYYY without using JS Date().
 * Avoids locale ambiguity and timezone shifts.
 */
export function parseFilingDate(raw: unknown): ParsedDateResult {
  if (raw === null || raw === undefined || raw === '') {
    return { normalized: null, format: 'MISSING', error: 'Date is missing.' };
  }
  if (typeof raw !== 'string') {
    return { normalized: null, format: 'INVALID', error: 'Date must be a string.' };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { normalized: null, format: 'MISSING', error: 'Date is empty.' };
  }

  const isoMatch = ISO_DATE_RE.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        normalized: null,
        format: 'INVALID',
        error: `Invalid calendar date: ${trimmed}`,
      };
    }
    return {
      normalized: formatIsoDate(year, month, day),
      format: 'ISO_YYYY_MM_DD',
      error: null,
    };
  }

  const dmyMatch = DMY_SLASH_RE.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        normalized: null,
        format: 'INVALID',
        error: `Invalid calendar date (expected DD/MM/YYYY): ${trimmed}`,
      };
    }
    return {
      normalized: formatIsoDate(year, month, day),
      format: 'DMY_SLASH',
      error: null,
    };
  }

  return {
    normalized: null,
    format: 'INVALID',
    error: `Unsupported date format (expected YYYY-MM-DD or DD/MM/YYYY): ${trimmed}`,
  };
}

/**
 * Computes day difference (toIso - fromIso) using pure UTC epoch arithmetic
 * on validated YYYY-MM-DD strings. Zero timezone drift.
 */
export function diffDaysIso(fromIso: string, toIso: string): number {
  const fromMatch = ISO_DATE_RE.exec(fromIso);
  const toMatch = ISO_DATE_RE.exec(toIso);
  if (!fromMatch || !toMatch) {
    throw new Error('diffDaysIso expects YYYY-MM-DD strings.');
  }
  const fromUtc = Date.UTC(Number(fromMatch[1]), Number(fromMatch[2]) - 1, Number(fromMatch[3]));
  const toUtc = Date.UTC(Number(toMatch[1]), Number(toMatch[2]) - 1, Number(toMatch[3]));
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

/**
 * Validates Indian financial year string "YYYY-YY" where end suffix equals (start + 1) % 100.
 */
export function isValidFinancialYear(fy: unknown): fy is string {
  if (typeof fy !== 'string') return false;
  const match = FY_RE.exec(fy.trim());
  if (!match) return false;
  const startYear = Number(match[1]);
  const endSuffix = Number(match[2]);
  if (startYear < 1800 || startYear > 2200) return false;
  return (startYear + 1) % 100 === endSuffix;
}

export function financialYearStartYear(fy: string): number {
  return Number(fy.slice(0, 4));
}

export function makeFinancialYear(startYear: number): string {
  return `${startYear}-${pad2((startYear + 1) % 100)}`;
}

/**
 * Returns Indian FY bounds (April 1 to March 31) for a valid FY string.
 */
export function financialYearBounds(fy: string): { start: string; end: string } {
  const startYear = financialYearStartYear(fy);
  return {
    start: formatIsoDate(startYear, 4, 1),
    end: formatIsoDate(startYear + 1, 3, 31),
  };
}

/**
 * Maps a validated YYYY-MM-DD date to its Indian financial year (Apr 1 - Mar 31).
 */
export function dateToFinancialYear(isoDate: string): string | null {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const startYear = month >= 4 ? year : year - 1;
  return makeFinancialYear(startYear);
}

/**
 * Generates inclusive sequence of financial years from startFy to endFy.
 * Bounded to a maximum span of 150 years to protect against malformed or adversarial FY ranges.
 */
export const MAX_FINANCIAL_YEAR_SPAN = 150;

export function generateFinancialYearRange(startFy: string, endFy: string): string[] {
  const start = financialYearStartYear(startFy);
  const end = financialYearStartYear(endFy);
  if (end < start) return [];
  const cappedEnd = Math.min(end, start + MAX_FINANCIAL_YEAR_SPAN - 1);
  const years: string[] = [];
  for (let y = start; y <= cappedEnd; y += 1) {
    years.push(makeFinancialYear(y));
  }
  return years;
}

/**
 * Compares two YYYY-MM-DD ISO strings chronologically. Nulls sort last.
 */
export function compareIsoDates(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}
