import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { processFilings } from '../src/lib/processFilings.ts';

function loadOfficial() {
  return JSON.parse(readFileSync(resolve(process.cwd(), 'data/filings.json'), 'utf8')) as {
    company: string;
    note: string;
    filings: Array<Record<string, unknown>>;
  };
}

describe('Phase 8 independent adversarial audit regressions', () => {
  it('independently confirms loan chronology discrepancy is exactly -204 days', () => {
    const res = processFilings(loadOfficial());
    const pair = res.loanPairs[0]!;
    // Independent oracle: Jul(31)+Aug(31)+Sep(30)+Oct(31)+Nov(30)+Dec(31)+Jan(20) = 204
    const oracleDays = 31 + 31 + 30 + 31 + 30 + 31 + 20;
    expect(pair.daysDifference).toBe(-oracleDays);
    expect(pair.explanation).toContain('204 day(s) before');
  });

  it('deduplicates identical records even when JSON property order differs', () => {
    const res = processFilings({
      company: 'PropOrder Co',
      filings: [
        {
          id: 'P1',
          form: 'Accounts',
          filed: '29/10/2019',
          financial_year: '2018-19',
          unit: 'lakhs',
          revenue: 214.7,
          profit: 18.2,
        },
        {
          profit: 18.2,
          revenue: 214.7,
          unit: 'lakhs',
          financial_year: '2018-19',
          filed: '2019-10-29',
          form: 'Accounts',
          id: 'P1',
        },
      ],
    });
    expect(res.duplicates).toHaveLength(1);
    expect(res.duplicates[0]?.type).toBe('exact_semantic_duplicate');
    expect(res.canonicalRecords).toHaveLength(1);
    expect(res.financialSeries[0]?.revenueInr).toBe(21470000);
  });

  it('produces identical canonical financial series and current board when filings array is reversed', () => {
    const official = loadOfficial();
    const forward = processFilings(official);
    const reversed = processFilings({
      ...official,
      filings: [...official.filings].reverse(),
    });

    expect(reversed.financialSeries.map((r) => [r.financialYear, r.revenueInr, r.profitInr])).toEqual(
      forward.financialSeries.map((r) => [r.financialYear, r.revenueInr, r.profitInr]),
    );
    expect(reversed.metrics.latestRevenueInr).toBe(forward.metrics.latestRevenueInr);
    expect(reversed.metrics.latestProfitInr).toBe(forward.metrics.latestProfitInr);
    expect(reversed.directorHistory.currentDirectors).toEqual(
      forward.directorHistory.currentDirectors,
    );
  });

  it('never produces Infinity or NaN on zero/negative revenue transitions', () => {
    const res = processFilings({
      company: 'EdgeBase Co',
      filings: [
        {
          id: 'Z0',
          form: 'Accounts',
          filed: '2023-10-10',
          financial_year: '2022-23',
          unit: 'rupees',
          revenue: 0,
          profit: -100,
        },
        {
          id: 'Z1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'rupees',
          revenue: 500000,
          profit: 50000,
        },
      ],
    });

    const row1 = res.financialSeries[0]!;
    const row2 = res.financialSeries[1]!;
    expect(row1.profitMarginPct).toBeNull();
    expect(row2.yoyRevenuePct).toBeNull();
    expect(row2.yoyRevenueDeltaInr).toBe(500000);
    expect(Number.isFinite(row2.profitMarginPct)).toBe(true);
  });

  it('keeps custom dataset narratives truthful without demo leakage or unsupported claims', () => {
    const res = processFilings({
      company: 'Kaveri Instruments LLP',
      filings: [
        {
          id: 'K1',
          form: 'Accounts',
          filed: '2024-10-15',
          financial_year: '2023-24',
          unit: 'crores',
          revenue: 2.5,
          profit: -0.25,
        },
      ],
    });
    const text = res.narrative.join(' ');
    expect(text).toContain('Kaveri Instruments LLP');
    expect(text).not.toContain('Tarangini');
    expect(text).not.toContain('Sample Bank');
    expect(text).not.toContain('non-compliant');
    expect(text).not.toContain('repaid');
    expect(text).not.toContain('creditworthy');
  });
});
