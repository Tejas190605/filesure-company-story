import { describe, expect, it } from 'vitest';
import { convertToInr } from '../src/lib/currency.ts';
import {
  dateToFinancialYear,
  diffDaysIso,
  isLeapYear,
  isValidFinancialYear,
  parseFilingDate,
} from '../src/lib/dates.ts';
import {
  formatInrCompact,
  formatInrExact,
  formatPercent,
} from '../src/lib/format.ts';

describe('Date normalization and validation', () => {
  it('parses ISO YYYY-MM-DD and DD/MM/YYYY safely without timezone drift', () => {
    expect(parseFilingDate('2019-10-29')).toEqual({
      normalized: '2019-10-29',
      format: 'ISO_YYYY_MM_DD',
      error: null,
    });
    expect(parseFilingDate('29/10/2019')).toEqual({
      normalized: '2019-10-29',
      format: 'DMY_SLASH',
      error: null,
    });
  });

  it('validates leap years strictly', () => {
    expect(isLeapYear(2020)).toBe(true);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2023)).toBe(false);

    expect(parseFilingDate('2020-02-29').normalized).toBe('2020-02-29');
    expect(parseFilingDate('29/02/2020').normalized).toBe('2020-02-29');
    expect(parseFilingDate('2023-02-29').normalized).toBeNull();
    expect(parseFilingDate('2023-02-29').format).toBe('INVALID');
    expect(parseFilingDate('2024-02-29').normalized).toBe('2024-02-29');
    expect(parseFilingDate('1900-02-29').normalized).toBeNull();
  });

  it('rejects impossible calendar dates and unsupported formats', () => {
    expect(parseFilingDate('2023-04-31').format).toBe('INVALID');
    expect(parseFilingDate('2023-13-01').format).toBe('INVALID');
    expect(parseFilingDate('10-29-2019').format).toBe('INVALID');
    expect(parseFilingDate('').format).toBe('MISSING');
    expect(parseFilingDate(null).format).toBe('MISSING');
  });

  it('computes exact day differences and Indian financial year mapping', () => {
    expect(diffDaysIso('2019-06-30', '2020-01-20')).toBe(204);
    expect(diffDaysIso('2020-01-20', '2019-06-30')).toBe(-204);
    expect(dateToFinancialYear('2020-03-31')).toBe('2019-20');
    expect(dateToFinancialYear('2020-04-01')).toBe('2020-21');
    expect(isValidFinancialYear('2024-25')).toBe(true);
    expect(isValidFinancialYear('2024-26')).toBe(false);
    expect(isValidFinancialYear('1999-00')).toBe(true);
  });
});

describe('Currency conversion and formatting', () => {
  it('converts rupees, lakhs, and crores without floating-point artifacts', () => {
    expect(convertToInr(1840000, 'rupees')).toBe(1840000);
    expect(convertToInr(198.3, 'lakhs')).toBe(19830000);
    expect(convertToInr(-22.6, 'lakhs')).toBe(-2260000);
    expect(convertToInr(6.38, 'crores')).toBe(63800000);
    expect(convertToInr(0.54, 'crores')).toBe(5400000);
    expect(convertToInr(8.91, 'lakhs')).toBe(891000);
    expect(convertToInr(0.77, 'lakhs')).toBe(77000);
    expect(convertToInr(1124.6, 'lakhs')).toBe(112460000);
    expect(convertToInr(102.3, 'lakhs')).toBe(10230000);
    expect(convertToInr(0, 'crores')).toBe(0);
  });

  it('formats Indian currency strings accurately', () => {
    expect(formatInrExact(112460000)).toBe('₹11,24,60,000');
    expect(formatInrExact(-2260000)).toBe('-₹22,60,000');
    expect(formatInrCompact(112460000)).toBe('₹11.25 Cr');
    expect(formatInrCompact(891000)).toBe('₹8.91 L');
    expect(formatInrCompact(-310000)).toBe('-₹3.10 L');
    expect(formatInrCompact(77000)).toBe('₹77,000');
    expect(formatPercent(9.0965676685, 2)).toBe('9.10%');
    expect(formatPercent(null)).toBe('—');
  });
});
