import {
  compareIsoDates,
  dateToFinancialYear,
  diffDaysIso,
  financialYearBounds,
  generateFinancialYearRange,
} from './dates.ts';
import type {
  AccountsFiling,
  AnnualReturnFiling,
  DataQualityFinding,
  FinancialYearCoverage,
  FinancialYearRow,
  NormalizedFiling,
  RevisionDifference,
  SupersededAccount,
} from './types.ts';

export interface FinancialsOutput {
  financialSeries: FinancialYearRow[];
  supersededAccounts: SupersededAccount[];
  coverage: FinancialYearCoverage;
  findings: DataQualityFinding[];
}

function isAccountsFiling(r: NormalizedFiling): r is AccountsFiling {
  return r.form === 'Accounts' && r.isKnownForm;
}

function isAnnualReturnFiling(r: NormalizedFiling): r is AnnualReturnFiling {
  return r.form === 'Annual return' && r.isKnownForm;
}

function computeRevisionDiff(original: AccountsFiling, revised: AccountsFiling): RevisionDifference {
  const revenueDeltaInr = revised.revenueInr - original.revenueInr;
  const revenueDeltaPct =
    original.revenueInr > 0 ? (revenueDeltaInr / original.revenueInr) * 100 : null;
  const profitDeltaInr = revised.profitInr - original.profitInr;
  const profitDeltaPct =
    original.profitInr !== 0 ? (profitDeltaInr / Math.abs(original.profitInr)) * 100 : null;
  const marginDeltaPp =
    revised.profitMarginPct !== null && original.profitMarginPct !== null
      ? revised.profitMarginPct - original.profitMarginPct
      : null;

  return {
    revenueDeltaInr,
    revenueDeltaPct,
    profitDeltaInr,
    profitDeltaPct,
    marginDeltaPp,
  };
}

/**
 * Selects canonical accounts per financial year using explicit revision evidence.
 * - Single account -> canonical.
 * - Multiple accounts where exactly one latest filing is explicitly marked Revised/Restated/Amended
 *   -> selects that revision and preserves earlier filings as superseded with exact diffs.
 * - Multiple accounts without clear explicit revision evidence (or ambiguous ties)
 *   -> marks the FY as "ambiguous" instead of blindly assuming latest supersedes earlier.
 */
export function buildFinancialSeries(
  canonicalRecords: NormalizedFiling[],
  incorporatedDate: string | null,
): FinancialsOutput {
  const findings: DataQualityFinding[] = [];
  const supersededAccounts: SupersededAccount[] = [];

  const accountsByFy = new Map<string, AccountsFiling[]>();
  const annualReturnsByFy = new Map<string, AnnualReturnFiling[]>();

  for (const record of canonicalRecords) {
    if (isAccountsFiling(record) && record.financialYear) {
      const list = accountsByFy.get(record.financialYear);
      if (list) list.push(record);
      else accountsByFy.set(record.financialYear, [record]);
    } else if (isAnnualReturnFiling(record) && record.financialYear) {
      const list = annualReturnsByFy.get(record.financialYear);
      if (list) list.push(record);
      else annualReturnsByFy.set(record.financialYear, [record]);
    }
  }

  const allPresentYears = new Set<string>([
    ...accountsByFy.keys(),
    ...annualReturnsByFy.keys(),
  ]);

  if (allPresentYears.size === 0) {
    return {
      financialSeries: [],
      supersededAccounts: [],
      coverage: {
        expectedYears: [],
        accountYearsPresent: [],
        accountYearsMissing: [],
        annualReturnYearsPresent: [],
        annualReturnYearsMissing: [],
      },
      findings,
    };
  }

  const sortedPresentYears = [...allPresentYears].sort();
  const minFy = sortedPresentYears[0]!;
  const maxFy = sortedPresentYears[sortedPresentYears.length - 1]!;
  const expectedYears = generateFinancialYearRange(minFy, maxFy);

  const accountYearsPresent: string[] = [];
  const accountYearsMissing: string[] = [];
  const annualReturnYearsPresent: string[] = [];
  const annualReturnYearsMissing: string[] = [];

  const financialSeries: FinancialYearRow[] = [];

  for (const fy of expectedYears) {
    const accounts = (accountsByFy.get(fy) ?? []).slice().sort((a, b) => {
      const dateCmp = compareIsoDates(a.filedDate, b.filedDate);
      return dateCmp !== 0 ? dateCmp : a.rawIndex - b.rawIndex;
    });

    const returns = (annualReturnsByFy.get(fy) ?? []).slice().sort((a, b) => {
      const dateCmp = compareIsoDates(a.filedDate, b.filedDate);
      return dateCmp !== 0 ? dateCmp : a.rawIndex - b.rawIndex;
    });

    const annualReturn = returns.length > 0 ? returns[returns.length - 1] ?? null : null;
    if (annualReturn) {
      annualReturnYearsPresent.push(fy);
    } else {
      annualReturnYearsMissing.push(fy);
    }

    const bounds = financialYearBounds(fy);
    const incFy = incorporatedDate ? dateToFinancialYear(incorporatedDate) : null;
    const isPartialYear = Boolean(incorporatedDate && incFy === fy && incorporatedDate > bounds.start);
    const partialYearDays =
      isPartialYear && incorporatedDate ? diffDaysIso(incorporatedDate, bounds.end) + 1 : null;

    if (accounts.length === 0) {
      accountYearsMissing.push(fy);
      financialSeries.push({
        financialYear: fy,
        status: 'missing',
        canonicalAccount: null,
        supersededAccounts: [],
        ambiguousAccounts: [],
        revenueInr: null,
        profitInr: null,
        profitMarginPct: null,
        yoyRevenueDeltaInr: null,
        yoyRevenuePct: null,
        yoyProfitDeltaInr: null,
        yoyComparable: false,
        yoyQualification: 'No financial accounts in supplied dataset.',
        isPartialYear,
        partialYearDays,
        filingIntervalDays: null,
        hasAnomalyWarning: false,
        anomalyCodes: [],
        annualReturn,
        shareholders: annualReturn?.shareholders ?? null,
      });
      continue;
    }

    let canonicalAccount: AccountsFiling | null = null;
    const rowSuperseded: AccountsFiling[] = [];
    let rowAmbiguous: AccountsFiling[] = [];
    let status: 'reported' | 'ambiguous' = 'reported';

    if (accounts.length === 1) {
      canonicalAccount = accounts[0]!;
    } else {
      const explicitRevisions = accounts.filter((a) => a.isExplicitRevision);
      if (explicitRevisions.length === 1) {
        const rev = explicitRevisions[0]!;
        const others = accounts.filter((a) => a !== rev);
        // Verify explicit revision is not strictly dated earlier than an original record
        const hasLaterOriginal = others.some(
          (o) => o.filedDate && rev.filedDate && o.filedDate > rev.filedDate,
        );
        if (!hasLaterOriginal) {
          canonicalAccount = rev;
          for (const orig of others) {
            rowSuperseded.push(orig);
            const diff = computeRevisionDiff(orig, rev);
            supersededAccounts.push({
              financialYear: fy,
              superseded: orig,
              replacedBy: rev,
              diff,
            });
            findings.push({
              code: 'ACCOUNTS_REVISED_SUPERSEDED',
              category: 'resolved_duplicate_or_revision',
              severity: 'info',
              resolutionStatus: 'resolved',
              affectedFilingIds: [orig.id, rev.id],
              title: `FY ${fy} accounts revised (${rev.id} supersedes ${orig.id})`,
              explanation: `FY ${fy} has an explicit revised filing (${rev.id}, note: "${rev.note ?? 'Revised'}") filed after ${orig.id}. Canonical figures use ${rev.id}.`,
              evidence: {
                financialYear: fy,
                originalId: orig.id,
                originalRevenueInr: orig.revenueInr,
                originalProfitInr: orig.profitInr,
                revisedId: rev.id,
                revisedRevenueInr: rev.revenueInr,
                revisedProfitInr: rev.profitInr,
                revenueDeltaInr: diff.revenueDeltaInr,
                profitDeltaInr: diff.profitDeltaInr,
                marginDeltaPp: diff.marginDeltaPp,
              },
              handlingDecision:
                'Used the explicitly marked revised filing in canonical calculations and preserved the original filing as superseded historical evidence.',
              remainingUncertainty: 'The reason for the revision is not stated in the supplied data.',
            });
          }
        } else {
          status = 'ambiguous';
          rowAmbiguous = accounts;
        }
      } else {
        // Multiple revisions without a single unambiguous explicit revision
        status = 'ambiguous';
        rowAmbiguous = accounts;
      }

      if (status === 'ambiguous') {
        findings.push({
          code: 'ACCOUNTS_MULTIPLE_AMBIGUOUS',
          category: 'unresolved_chronology_contradiction',
          severity: 'warning',
          resolutionStatus: 'unresolved',
          affectedFilingIds: rowAmbiguous.map((a) => a.id),
          title: `Multiple ambiguous accounts filings for FY ${fy}`,
          explanation: `FY ${fy} has ${rowAmbiguous.length} accounts filings without a single unambiguous revision rule.`,
          evidence: {
            financialYear: fy,
            filings: rowAmbiguous.map((a) => ({
              id: a.id,
              filedDate: a.filedDate,
              revenueInr: a.revenueInr,
              profitInr: a.profitInr,
              note: a.note,
            })),
          },
          handlingDecision:
            'Did not blindly pick the latest filing; marked FY as ambiguous and preserved all candidate filings.',
          remainingUncertainty: 'Requires confirmation of which accounts filing is authoritative.',
        });
      }
    }

    if (canonicalAccount) {
      accountYearsPresent.push(fy);
    }

    const filingIntervalDays =
      canonicalAccount?.filedDate ? diffDaysIso(bounds.end, canonicalAccount.filedDate) : null;

    financialSeries.push({
      financialYear: fy,
      status,
      canonicalAccount,
      supersededAccounts: rowSuperseded,
      ambiguousAccounts: rowAmbiguous,
      revenueInr: canonicalAccount?.revenueInr ?? null,
      profitInr: canonicalAccount?.profitInr ?? null,
      profitMarginPct: canonicalAccount?.profitMarginPct ?? null,
      yoyRevenueDeltaInr: null,
      yoyRevenuePct: null,
      yoyProfitDeltaInr: null,
      yoyComparable: false,
      yoyQualification: null,
      isPartialYear,
      partialYearDays,
      filingIntervalDays,
      hasAnomalyWarning: false,
      anomalyCodes: [],
      annualReturn,
      shareholders: annualReturn?.shareholders ?? null,
    });
  }

  // Compute consecutive-year YoY metrics only when both FYs have canonical reported accounts
  for (let i = 1; i < financialSeries.length; i += 1) {
    const prev = financialSeries[i - 1]!;
    const curr = financialSeries[i]!;

    if (curr.status !== 'reported' || curr.revenueInr === null || curr.profitInr === null) {
      continue;
    }

    if (prev.status !== 'reported' || prev.revenueInr === null || prev.profitInr === null) {
      curr.yoyQualification =
        prev.status === 'missing'
          ? `Prior financial year (FY ${prev.financialYear}) accounts are absent from the supplied dataset.`
          : `Prior financial year (FY ${prev.financialYear}) accounts are ambiguous.`;
      continue;
    }

    curr.yoyRevenueDeltaInr = curr.revenueInr - prev.revenueInr;
    curr.yoyRevenuePct =
      prev.revenueInr > 0 ? ((curr.revenueInr - prev.revenueInr) / prev.revenueInr) * 100 : null;
    curr.yoyProfitDeltaInr = curr.profitInr - prev.profitInr;
    curr.yoyComparable = true;

    if (prev.isPartialYear) {
      curr.yoyQualification = `Compared against a partial first financial year (FY ${prev.financialYear}, ${prev.partialYearDays ?? 'unknown'} days).`;
    }
  }

  // Explicit resolved finding for mixed monetary units converted to INR
  const reportedAccounts = financialSeries
    .map((r) => r.canonicalAccount)
    .filter((a): a is AccountsFiling => a !== null);
  const distinctUnits = [...new Set(reportedAccounts.map((a) => a.unit))].sort();
  if (distinctUnits.length > 1) {
    const unitBreakdown = Object.fromEntries(
      distinctUnits.map((u) => [
        u,
        reportedAccounts.filter((a) => a.unit === u).map((a) => a.id),
      ]),
    );
    findings.push({
      code: 'CURRENCY_UNITS_NORMALIZED',
      category: 'resolved_normalization',
      severity: 'info',
      resolutionStatus: 'resolved',
      affectedFilingIds: reportedAccounts.map((a) => a.id),
      title: 'Mixed monetary units converted to INR',
      explanation: `Financial accounts used ${distinctUnits.length} different declared units (${distinctUnits.join(', ')}). Each figure was converted into INR using its declared unit so years can be compared consistently.`,
      evidence: {
        unitsFound: distinctUnits,
        filingIdsByUnit: unitBreakdown,
        multipliers: { rupees: 1, lakhs: 100_000, crores: 10_000_000 },
      },
      handlingDecision:
        'Applied decimal-safe conversion into INR using declared units only (never inferred from number magnitude). Preserved original reported values and units for inspection.',
      remainingUncertainty:
        'Conversion assumes each filing declared the intended unit; see unresolved anomalies for suspected unit-label discrepancies.',
    });
  }

  // Coverage gap findings (explicitly never asserting non-compliance)
  if (accountYearsMissing.length > 0) {
    findings.push({
      code: 'COVERAGE_MISSING_ACCOUNTS',
      category: 'data_coverage_gap',
      severity: 'warning',
      resolutionStatus: 'unresolved',
      affectedFilingIds: [],
      title: `Financial accounts absent for ${accountYearsMissing.length} year(s)`,
      explanation: `No accounts filing is present in the supplied dataset for FY ${accountYearsMissing.join(', FY ')}. Missing records are not treated as zero revenue and do not establish regulatory non-compliance.`,
      evidence: { missingFinancialYears: accountYearsMissing },
      handlingDecision:
        'Left missing financial year(s) as null and excluded them from consecutive YoY comparisons.',
      remainingUncertainty:
        'Whether the missing accounts were omitted from this extract or not filed cannot be determined from the dataset alone.',
    });
  }

  if (annualReturnYearsMissing.length > 0) {
    findings.push({
      code: 'COVERAGE_MISSING_ANNUAL_RETURNS',
      category: 'data_coverage_gap',
      severity: 'info',
      resolutionStatus: 'unresolved',
      affectedFilingIds: [],
      title: `Annual returns absent for ${annualReturnYearsMissing.length} year(s)`,
      explanation: `Annual returns appear only for FY ${annualReturnYearsPresent.join(', FY ') || 'none'}. No annual return is present in the supplied dataset for FY ${annualReturnYearsMissing.join(', FY ')}.`,
      evidence: {
        presentYears: annualReturnYearsPresent,
        missingYears: annualReturnYearsMissing,
      },
      handlingDecision:
        'Reported shareholder counts only for years with an annual return; did not interpolate missing years.',
      remainingUncertainty:
        'Missing annual returns in this dataset do not establish regulatory non-compliance.',
    });
  }

  return {
    financialSeries,
    supersededAccounts,
    coverage: {
      expectedYears,
      accountYearsPresent,
      accountYearsMissing,
      annualReturnYearsPresent,
      annualReturnYearsMissing,
    },
    findings,
  };
}
