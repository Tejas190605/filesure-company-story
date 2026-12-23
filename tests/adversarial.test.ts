import { describe, expect, it } from 'vitest';
import { MAX_FINANCIAL_YEAR_SPAN, isValidFinancialYear } from '../src/lib/dates.ts';
import { processFilings } from '../src/lib/processFilings.ts';

describe('Adversarial data-engine checks', () => {
  it('handles negative revenue safely without computing misleading margin', () => {
    const res = processFilings({
      company: 'Credit Note Co',
      filings: [
        {
          id: 'N1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: -5,
          profit: -2,
        },
      ],
    });
    expect(res.ok).toBe(true);
    expect(res.financialSeries[0]?.revenueInr).toBe(-500000);
    expect(res.financialSeries[0]?.profitInr).toBe(-200000);
    expect(res.financialSeries[0]?.profitMarginPct).toBeNull();
  });

  it('handles extremely large monetary values without losing validity', () => {
    const res = processFilings({
      company: 'Mega Scale Co',
      filings: [
        {
          id: 'M1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'crores',
          revenue: 90000, // 9e11 INR
          profit: 4500,
        },
      ],
    });
    expect(res.ok).toBe(true);
    expect(res.financialSeries[0]?.revenueInr).toBe(900_000_000_000);
    expect(res.financialSeries[0]?.profitMarginPct).toBeCloseTo(5.0, 6);
  });

  it('caps unreasonably large financial-year ranges safely and rejects absurd FYs', () => {
    expect(isValidFinancialYear('1500-01')).toBe(false);
    expect(isValidFinancialYear('2500-01')).toBe(false);
    expect(isValidFinancialYear('2024-25')).toBe(true);

    const res = processFilings({
      company: 'Long Span Co',
      filings: [
        {
          id: 'L1',
          form: 'Accounts',
          filed: '1851-10-10',
          financial_year: '1850-51',
          unit: 'rupees',
          revenue: 1000,
          profit: 100,
        },
        {
          id: 'L2',
          form: 'Accounts',
          filed: '2151-10-10',
          financial_year: '2150-51',
          unit: 'rupees',
          revenue: 5000,
          profit: 500,
        },
      ],
    });
    expect(res.ok).toBe(true);
    expect(res.financialSeries.length).toBe(MAX_FINANCIAL_YEAR_SPAN);
  });

  it('does not cross-match multiple loans from the same lender with different amounts', () => {
    const res = processFilings({
      company: 'Multi Loan Co',
      filings: [
        { id: 'LN1', form: 'Loan registered', filed: '2021-01-10', financial_year: null, lender: 'Alpha Bank', amount_inr: 1000000 },
        { id: 'LN2', form: 'Loan repaid', filed: '2022-01-10', financial_year: null, lender: 'Alpha Bank', amount_inr: 1000000 },
        { id: 'LN3', form: 'Loan registered', filed: '2023-01-10', financial_year: null, lender: 'Alpha Bank', amount_inr: 2500000 },
      ],
    });
    expect(res.loanPairs).toHaveLength(2);
    expect(res.loanPairs.find((p) => p.amountInr === 1000000)?.status).toBe('matched_chronological_order');
    expect(res.loanPairs.find((p) => p.amountInr === 2500000)?.status).toBe('unmatched_registration');
  });

  it('handles missing company metadata and custom non-financial datasets cleanly', () => {
    const res = processFilings({
      filings: [
        { id: 'EV1', form: 'Custom Resolution', filed: '2024-03-10', financial_year: null },
      ],
    });
    expect(res.ok).toBe(true);
    expect(res.company.name).toBeNull();
    expect(res.findings.some((f) => f.code === 'COMPANY_NAME_MISSING')).toBe(true);
    expect(res.narrative.length).toBeGreaterThan(0);
    expect(res.narrative.join(' ')).toContain('No valid financial accounts');
  });

  it('handles HTML/script strings and prototype-like keys safely as plain data', () => {
    const xssJson = `{
      "company": "<script>window.__xss=true</script> <img src=x onerror=alert(1)>",
      "filings": [
        {
          "id": "XSS1",
          "form": "Accounts",
          "filed": "2024-10-10",
          "financial_year": "2023-24",
          "unit": "lakhs",
          "revenue": 10,
          "profit": 1,
          "__proto__": { "polluted": true }
        }
      ]
    }`;
    const res = processFilings(xssJson);
    expect(res.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(res.company.name).toContain('<script>');
  });

  it('scales cleanly across 100, 1000, 5000, and 10000 synthetic records', () => {
    for (const count of [100, 1000, 5000, 10000]) {
      const filings = Array.from({ length: count }, (_, i) => ({
        id: `PERF${i + 1}`,
        form: 'Custom Note',
        filed: `2024-01-${String((i % 28) + 1).padStart(2, '0')}`,
        financial_year: null,
      }));
      const start = performance.now();
      const res = processFilings({ company: `Scale ${count}`, filings });
      const elapsedMs = performance.now() - start;
      expect(res.ok).toBe(true);
      expect(res.stats.rawRecordCount).toBe(count);
      expect(elapsedMs).toBeLessThan(2000);
    }
  });
});
