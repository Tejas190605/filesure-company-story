import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { processFilings } from '../src/lib/processFilings.ts';

function loadOfficialJson(): unknown {
  const raw = readFileSync(resolve(process.cwd(), 'data/filings.json'), 'utf8');
  return JSON.parse(raw) as unknown;
}

describe('processFilings on official data/filings.json', () => {
  const result = processFilings(loadOfficialJson());

  it('validates counts, distinct forms, and company metadata', () => {
    expect(result.ok).toBe(true);
    expect(result.parseError).toBeNull();
    expect(result.company.name).toBe('Tarangini Packaging Private Limited');
    expect(result.company.incorporatedDate).toBe('2016-07-11');
    expect(result.company.initialCapitalInr).toBe(100000);

    expect(result.stats.rawRecordCount).toBe(19);
    expect(result.stats.validatedRecordCount).toBe(19);
    expect(result.stats.rejectedRecordCount).toBe(0);
    expect(result.stats.uniqueFilingIdCount).toBe(18);
    expect(result.stats.canonicalRecordCount).toBe(18);
    expect(result.stats.distinctFilingTypes).toHaveLength(8);
    expect(result.stats.canonicalFinancialYearsCount).toBe(8);
    expect(result.stats.missingFinancialYearsCount).toBe(1);
    expect(result.stats.annualReturnCount).toBe(3);
    expect(result.stats.missingAnnualReturnsCount).toBe(6);
  });

  it('produces all nine financial-year rows matching independent verification', () => {
    const expected = [
      { fy: '2016-17', rev: 1840000, prof: -310000, id: 'S1014', status: 'reported' },
      { fy: '2017-18', rev: 9640000, prof: 410000, id: 'S1042', status: 'reported' },
      { fy: '2018-19', rev: 21470000, prof: 1820000, id: 'S1081', status: 'reported' },
      { fy: '2019-20', rev: 19830000, prof: -2260000, id: 'S1129', status: 'reported' },
      { fy: '2020-21', rev: null, prof: null, id: null, status: 'missing' },
      { fy: '2021-22', rev: 41290000, prof: 2980000, id: 'S1171', status: 'reported' },
      { fy: '2022-23', rev: 63800000, prof: 5400000, id: 'S1204', status: 'reported' },
      { fy: '2023-24', rev: 891000, prof: 77000, id: 'S1239', status: 'reported' },
      { fy: '2024-25', rev: 112460000, prof: 10230000, id: 'S1266', status: 'reported' },
    ];

    expect(result.financialSeries).toHaveLength(9);

    for (let i = 0; i < expected.length; i += 1) {
      const row = result.financialSeries[i]!;
      const exp = expected[i]!;
      expect(row.financialYear).toBe(exp.fy);
      expect(row.status).toBe(exp.status);
      expect(row.revenueInr).toBe(exp.rev);
      expect(row.profitInr).toBe(exp.prof);
      expect(row.canonicalAccount?.id ?? null).toBe(exp.id);
    }
  });

  it('computes latest revenue, profit, and profit margin accurately', () => {
    expect(result.metrics.latestFinancialYear).toBe('2024-25');
    expect(result.metrics.latestFilingDate).toBe('2025-10-30');
    expect(result.metrics.latestFilingId).toBe('S1266');
    expect(result.metrics.latestRevenueInr).toBe(112460000);
    expect(result.metrics.latestProfitInr).toBe(10230000);
    expect(result.metrics.latestProfitMarginPct).toBeCloseTo(9.0965676685, 6);
  });

  it('deduplicates S1081 while preserving both raw records and date formats', () => {
    expect(result.duplicates).toHaveLength(1);
    const dup = result.duplicates[0]!;
    expect(dup.id).toBe('S1081');
    expect(dup.type).toBe('exact_semantic_duplicate');
    expect(dup.rawRecords).toHaveLength(2);
    expect(dup.rawDates).toEqual(['29/10/2019', '2019-10-29']);
    expect(dup.canonicalRecord?.filedDate).toBe('2019-10-29');
    expect(result.rawRecords).toHaveLength(19);
  });

  it('selects revised FY 2021-22 filing S1171 and exposes S1166 revision diff', () => {
    expect(result.supersededAccounts).toHaveLength(1);
    const sup = result.supersededAccounts[0]!;
    expect(sup.financialYear).toBe('2021-22');
    expect(sup.superseded.id).toBe('S1166');
    expect(sup.replacedBy.id).toBe('S1171');
    expect(sup.superseded.revenueInr).toBe(40290000);
    expect(sup.superseded.profitInr).toBe(3150000);
    expect(sup.replacedBy.revenueInr).toBe(41290000);
    expect(sup.replacedBy.profitInr).toBe(2980000);
    expect(sup.diff.revenueDeltaInr).toBe(1000000);
    expect(sup.diff.profitDeltaInr).toBe(-170000);
  });

  it('handles FY 2020-21 gap and breaks YoY comparison for FY 2021-22', () => {
    expect(result.coverage.accountYearsMissing).toEqual(['2020-21']);
    const fy21 = result.financialSeries.find((r) => r.financialYear === '2021-22')!;
    expect(fy21.yoyComparable).toBe(false);
    expect(fy21.yoyRevenuePct).toBeNull();
    expect(fy21.yoyQualification).toContain('absent');
  });

  it('tracks partial first year and missing annual returns accurately', () => {
    const fy16 = result.financialSeries.find((r) => r.financialYear === '2016-17')!;
    expect(fy16.isPartialYear).toBe(true);
    expect(fy16.partialYearDays).toBe(264);

    expect(result.coverage.annualReturnYearsPresent).toEqual(['2016-17', '2017-18', '2022-23']);
    expect(result.coverage.annualReturnYearsMissing).toEqual([
      '2018-19',
      '2019-20',
      '2020-21',
      '2021-22',
      '2023-24',
      '2024-25',
    ]);
    expect(result.metrics.latestShareholders).toBe(5);
    expect(result.metrics.latestShareholdersYear).toBe('2022-23');
  });

  it('preserves negative profit years as informational business observations', () => {
    const lossFindings = result.findings.filter((f) => f.code === 'REPORTED_LOSS_YEAR');
    expect(lossFindings).toHaveLength(2);
    expect(lossFindings.map((f) => f.category)).toEqual([
      'informational_business_observation',
      'informational_business_observation',
    ]);
    expect(lossFindings.flatMap((f) => f.affectedFilingIds).sort()).toEqual(['S1014', 'S1129']);
  });

  it('preserves both director changes on 2020-12-02 and computes share allotment proceeds', () => {
    const dec2Events = result.directorHistory.events.filter((e) => e.date === '2020-12-02');
    expect(dec2Events).toHaveLength(2);
    expect(dec2Events.map((e) => e.filingId)).toEqual(['S1130', 'S1131']);
    expect(result.directorHistory.currentDirectors).toEqual(['Meera Joshi', 'Farah Khan']);

    expect(result.shareAllotments.totalSharesAllotted).toBe(15000);
    expect(result.shareAllotments.totalRaisedInr).toBe(4500000);
    expect(result.shareAllotments.records[0]?.impliedPricePerShareInr).toBe(300);
  });

  it('flags loan chronology conflict without declaring loan repaid or outstanding', () => {
    expect(result.loanPairs).toHaveLength(1);
    const pair = result.loanPairs[0]!;
    expect(pair.status).toBe('chronology_conflict');
    expect(pair.registration?.id).toBe('S1102');
    expect(pair.repayment?.id).toBe('S1190');
    expect(pair.daysDifference).toBeLessThan(0);

    const loanFinding = result.findings.find((f) => f.code === 'LOAN_CHRONOLOGY_CONFLICT')!;
    expect(loanFinding.category).toBe('unresolved_chronology_contradiction');
    expect(loanFinding.resolutionStatus).toBe('unresolved');
    expect(loanFinding.affectedFilingIds.sort()).toEqual(['S1102', 'S1190']);
  });

  it('detects FY 2023-24 and FY 2024-25 revenue anomalies generically without altering values', () => {
    const fy24 = result.financialSeries.find((r) => r.financialYear === '2023-24')!;
    const fy25 = result.financialSeries.find((r) => r.financialYear === '2024-25')!;

    expect(fy24.revenueInr).toBe(891000);
    expect(fy24.profitInr).toBe(77000);
    expect(fy24.canonicalAccount?.unit).toBe('lakhs');
    expect(fy24.hasAnomalyWarning).toBe(true);
    expect(fy24.anomalyCodes).toContain('SHARP_REVENUE_DROP');

    expect(fy25.hasAnomalyWarning).toBe(true);
    expect(fy25.anomalyCodes).toContain('SHARP_REVENUE_RISE');

    const dropFinding = result.findings.find((f) => f.code === 'SHARP_REVENUE_DROP')!;
    expect(dropFinding.category).toBe('unresolved_financial_anomaly');
    expect(dropFinding.evidence.possibleUnitLabelHypothesis).toBe(true);
  });

  it('preserves provenance and builds a cautious narrative without legal/health claims', () => {
    for (const row of result.financialSeries) {
      if (row.canonicalAccount) {
        expect(row.canonicalAccount.raw).toBeDefined();
        expect(row.canonicalAccount.rawFiled).toBeTruthy();
      }
    }

    const joined = result.narrative.join(' ').toLowerCase();
    expect(joined).toContain('tarangini packaging private limited');
    expect(joined).toContain('11.25 cr');
    expect(joined).toContain('1.02 cr');
    expect(joined).toContain('9.10%');
    expect(joined).not.toContain('financially healthy');
    expect(joined).not.toContain('non-compliant');
    expect(joined).not.toContain('creditworthy');
  });

  it('emits an explicit resolved finding for mixed monetary units converted to INR', () => {
    const unitFinding = result.findings.find((f) => f.code === 'CURRENCY_UNITS_NORMALIZED');
    expect(unitFinding).toBeDefined();
    expect(unitFinding?.category).toBe('resolved_normalization');
    expect(unitFinding?.resolutionStatus).toBe('resolved');
    expect(unitFinding?.evidence.unitsFound).toEqual(['crores', 'lakhs', 'rupees']);
    expect(unitFinding?.affectedFilingIds).toContain('S1014');
    expect(unitFinding?.affectedFilingIds).toContain('S1204');
    expect(unitFinding?.affectedFilingIds).toContain('S1266');
  });

  it('excludes explicitly revised filing S1171 from original-account filing interval outlier flags', () => {
    const intervalFindings = result.findings.filter((f) => f.code === 'FILING_INTERVAL_OUTLIER');
    expect(intervalFindings).toHaveLength(1);
    expect(intervalFindings[0]?.affectedFilingIds).toEqual(['S1129']);
    expect(intervalFindings[0]?.evidence.revisedAccountsExcluded).toBe(true);
  });

  it('keeps clear distinctions between raw, deduplicated, selected, and superseded counts', () => {
    expect(result.stats.rawRecordCount).toBe(19);
    expect(result.stats.canonicalRecordCount).toBe(18);
    expect(result.stats.canonicalFinancialYearsCount).toBe(8);
    expect(result.stats.supersededAccountsCount).toBe(1);
  });
});
