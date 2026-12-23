import { describe, expect, it } from 'vitest';
import { processFilings } from '../src/lib/processFilings.ts';

describe('Edge cases and untrusted input resilience', () => {
  it('handles empty string and empty object safely', () => {
    const emptyStr = processFilings('');
    expect(emptyStr.ok).toBe(false);
    expect(emptyStr.findings[0]?.code).toBe('INPUT_EMPTY');

    const emptyObj = processFilings({});
    expect(emptyObj.ok).toBe(false);
    expect(emptyObj.findings[0]?.code).toBe('INPUT_INVALID_SCHEMA');

    const emptyFilings = processFilings({ company: 'Empty Co', filings: [] });
    expect(emptyFilings.ok).toBe(true);
    expect(emptyFilings.financialSeries).toHaveLength(0);
    expect(emptyFilings.metrics.latestRevenueInr).toBeNull();
  });

  it('handles invalid JSON syntax safely without crashing', () => {
    const bad = processFilings('{ "company": "Oops", ');
    expect(bad.ok).toBe(false);
    expect(bad.parseError).toContain('Invalid JSON');
    expect(bad.findings[0]?.code).toBe('INPUT_INVALID_JSON');
  });

  it('rejects malformed records while preserving valid records', () => {
    const mixed = processFilings({
      company: 'Mixed Co',
      filings: [
        {
          id: 'V1',
          form: 'Accounts',
          filed: '2024-10-15',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'BAD_DATE',
          form: 'Accounts',
          filed: '2023-02-29',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 50,
          profit: 5,
        },
        {
          id: 'BAD_UNIT',
          form: 'Accounts',
          filed: '2023-10-15',
          financial_year: '2022-23',
          unit: 'millions',
          revenue: 50,
          profit: 5,
        },
        {
          id: 'MISSING_PROFIT',
          form: 'Accounts',
          filed: '2022-10-15',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 50,
        },
        {
          id: 'BAD_REV',
          form: 'Accounts',
          filed: '2022-10-15',
          financial_year: '2021-22',
          unit: 'lakhs',
          revenue: 'not-a-number',
          profit: 5,
        },
      ],
    });

    expect(mixed.ok).toBe(true);
    expect(mixed.stats.validatedRecordCount).toBe(1);
    expect(mixed.stats.rejectedRecordCount).toBe(4);
    expect(mixed.metrics.latestRevenueInr).toBe(10000000);
  });

  it('handles zero revenue without dividing by zero', () => {
    const res = processFilings({
      company: 'Zero Rev Co',
      filings: [
        {
          id: 'Z1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'rupees',
          revenue: 0,
          profit: -50000,
        },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.financialSeries[0]?.revenueInr).toBe(0);
    expect(res.financialSeries[0]?.profitInr).toBe(-50000);
    expect(res.financialSeries[0]?.profitMarginPct).toBeNull();
  });

  it('flags conflicting duplicate IDs without silently overwriting either record', () => {
    const res = processFilings({
      company: 'Conflict Co',
      filings: [
        {
          id: 'DUP1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'DUP1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 120,
          profit: 15,
        },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.duplicates).toHaveLength(1);
    expect(res.duplicates[0]?.type).toBe('conflicting_duplicate');
    expect(res.duplicates[0]?.canonicalRecord).toBeNull();
    expect(res.canonicalRecords).toHaveLength(0);
    expect(res.findings.some((f) => f.code === 'DUPLICATE_CONFLICTING_ID')).toBe(true);
  });

  it('marks multiple accounts without unambiguous revision evidence as ambiguous', () => {
    const res = processFilings({
      company: 'Ambiguous Co',
      filings: [
        {
          id: 'A1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'A2',
          form: 'Accounts',
          filed: '2024-11-10',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 110,
          profit: 12,
        },
      ],
    });

    expect(res.financialSeries[0]?.status).toBe('ambiguous');
    expect(res.financialSeries[0]?.revenueInr).toBeNull();
    expect(res.findings.some((f) => f.code === 'ACCOUNTS_MULTIPLE_AMBIGUOUS')).toBe(true);
  });

  it('preserves unrelated same-day events and unknown filing types', () => {
    const res = processFilings({
      company: 'Events Co',
      filings: [
        { id: 'E1', form: 'Director left', filed: '2022-05-01', financial_year: null, name: 'A' },
        { id: 'E2', form: 'Director joined', filed: '2022-05-01', financial_year: null, name: 'B' },
        { id: 'E3', form: 'Custom Board Note', filed: '2022-05-01', financial_year: null },
      ],
    });

    expect(res.duplicates).toHaveLength(0);
    expect(res.canonicalRecords).toHaveLength(3);
    expect(res.findings.some((f) => f.code === 'UNKNOWN_FILING_FORM')).toBe(true);
  });

  it('handles extremely long company names and 10,000 synthetic filing records', () => {
    const longName = `LongCo ${'X'.repeat(5000)}`;
    const syntheticFilings = Array.from({ length: 10_000 }, (_, i) => ({
      id: `SYN${String(i + 1).padStart(5, '0')}`,
      form: 'Custom Note',
      filed: '2024-01-15',
      financial_year: null,
      payload: `Item ${i}`,
    }));

    const res = processFilings({
      company: longName,
      filings: syntheticFilings,
    });

    expect(res.ok).toBe(true);
    expect(res.company.name).toBe(longName);
    expect(res.stats.rawRecordCount).toBe(10_000);
    expect(res.stats.canonicalRecordCount).toBe(10_000);
  });
});
