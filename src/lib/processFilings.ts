import { detectFinancialAnomalies } from './anomalies.ts';
import { deduplicateFilings } from './deduplication.ts';
import { buildFinancialSeries } from './financials.ts';
import { buildBusinessNarrative } from './narrative.ts';
import { extractCompanyEvents } from './timeline.ts';
import type {
  DataQualityFinding,
  FinancialSummaryMetrics,
  ProcessFilingsResult,
  ProcessingStatistics,
} from './types.ts';
import { validateInput } from './validation.ts';

function computeMetrics(
  result: Pick<
    ProcessFilingsResult,
    'financialSeries' | 'shareAllotments'
  >,
): FinancialSummaryMetrics {
  const reportedRows = result.financialSeries.filter(
    (r) => r.status === 'reported' && r.canonicalAccount !== null,
  );
  const latestRow = reportedRows.length > 0 ? reportedRows[reportedRows.length - 1]! : null;
  const earliestRow = reportedRows.length > 0 ? reportedRows[0]! : null;

  const arRows = result.financialSeries.filter((r) => r.shareholders !== null);
  const latestAr = arRows.length > 0 ? arRows[arRows.length - 1]! : null;

  return {
    latestFinancialYear: latestRow?.financialYear ?? null,
    latestFilingDate: latestRow?.canonicalAccount?.filedDate ?? null,
    latestRevenueInr: latestRow?.revenueInr ?? null,
    latestProfitInr: latestRow?.profitInr ?? null,
    latestProfitMarginPct: latestRow?.profitMarginPct ?? null,
    latestFilingId: latestRow?.canonicalAccount?.id ?? null,
    earliestReportedYear: earliestRow?.financialYear ?? null,
    reportedYearsCount: reportedRows.length,
    missingYearsCount: result.financialSeries.filter((r) => r.status === 'missing').length,
    totalSharesAllotted: result.shareAllotments.totalSharesAllotted,
    totalEquityRaisedInr: result.shareAllotments.totalRaisedInr,
    latestShareholders: latestAr?.shareholders ?? null,
    latestShareholdersYear: latestAr?.financialYear ?? null,
  };
}

function countFindingsByStatus(findings: DataQualityFinding[]): ProcessingStatistics['findingsCountByStatus'] {
  let resolved = 0;
  let unresolved = 0;
  let informational = 0;
  for (const f of findings) {
    if (f.resolutionStatus === 'resolved') resolved += 1;
    else if (f.resolutionStatus === 'unresolved') unresolved += 1;
    else informational += 1;
  }
  return { resolved, unresolved, informational };
}

/**
 * Pure top-level data-processing pipeline.
 * Accepts unknown JSON string or parsed object and returns a structured,
 * provenance-preserving result without mutating input or inventing facts.
 */
export function processFilings(input: unknown): ProcessFilingsResult {
  const validation = validateInput(input);

  if (!validation.ok) {
    return {
      ok: false,
      parseError: validation.parseError,
      company: validation.company,
      rawRecords: validation.rawRecords,
      normalizedRecords: [],
      canonicalRecords: [],
      rejectedRecords: validation.rejectedRecords,
      duplicates: [],
      financialSeries: [],
      supersededAccounts: [],
      coverage: {
        expectedYears: [],
        accountYearsPresent: [],
        accountYearsMissing: [],
        annualReturnYearsPresent: [],
        annualReturnYearsMissing: [],
      },
      timeline: [],
      directorHistory: {
        initialDirectors: [],
        events: [],
        currentDirectors: [],
      },
      shareAllotments: {
        records: [],
        totalSharesAllotted: 0,
        totalRaisedInr: 0,
        initialCapitalInr: null,
      },
      loanPairs: [],
      loanFilings: [],
      findings: validation.findings,
      metrics: {
        latestFinancialYear: null,
        latestFilingDate: null,
        latestRevenueInr: null,
        latestProfitInr: null,
        latestProfitMarginPct: null,
        latestFilingId: null,
        earliestReportedYear: null,
        reportedYearsCount: 0,
        missingYearsCount: 0,
        totalSharesAllotted: 0,
        totalEquityRaisedInr: 0,
        latestShareholders: null,
        latestShareholdersYear: null,
      },
      narrative: ['Unable to process the supplied input. Please check the reported validation errors.'],
      stats: {
        rawRecordCount: 0,
        validatedRecordCount: 0,
        rejectedRecordCount: 0,
        uniqueFilingIdCount: 0,
        canonicalRecordCount: 0,
        duplicateGroupCount: 0,
        conflictingDuplicateCount: 0,
        distinctFilingTypes: [],
        accountsRecordCount: 0,
        canonicalFinancialYearsCount: 0,
        supersededAccountsCount: 0,
        missingFinancialYearsCount: 0,
        annualReturnCount: 0,
        missingAnnualReturnsCount: 0,
        findingsCountByStatus: countFindingsByStatus(validation.findings),
      },
    };
  }

  const dedupe = deduplicateFilings(validation.normalizedRecords);
  const events = extractCompanyEvents(dedupe.canonicalRecords);
  const company = {
    ...validation.company,
    incorporatedDate: events.incorporatedDate,
    initialCapitalInr: events.initialCapitalInr,
  };

  const financials = buildFinancialSeries(dedupe.canonicalRecords, events.incorporatedDate);
  const anomalyFindings = detectFinancialAnomalies(financials.financialSeries);

  const findings: DataQualityFinding[] = [
    ...validation.findings,
    ...dedupe.findings,
    ...financials.findings,
    ...events.findings,
    ...anomalyFindings,
  ];

  const metrics = computeMetrics({
    financialSeries: financials.financialSeries,
    shareAllotments: events.shareAllotments,
  });

  const narrative = buildBusinessNarrative({
    company,
    metrics,
    coverage: financials.coverage,
    directorHistory: events.directorHistory,
    shareAllotments: events.shareAllotments,
    loanPairs: events.loanPairs,
    findings,
  });

  const uniqueFilingIds = new Set(validation.normalizedRecords.map((r) => r.id));
  const distinctFilingTypes = [...new Set(validation.normalizedRecords.map((r) => r.form))].sort();
  const accountsRecordCount = validation.normalizedRecords.filter((r) => r.form === 'Accounts').length;

  const stats: ProcessingStatistics = {
    rawRecordCount: validation.rawRecords.length,
    validatedRecordCount: validation.normalizedRecords.length,
    rejectedRecordCount: validation.rejectedRecords.length,
    uniqueFilingIdCount: uniqueFilingIds.size,
    canonicalRecordCount: dedupe.canonicalRecords.length,
    duplicateGroupCount: dedupe.duplicates.length,
    conflictingDuplicateCount: dedupe.duplicates.filter((d) => d.type === 'conflicting_duplicate')
      .length,
    distinctFilingTypes,
    accountsRecordCount,
    canonicalFinancialYearsCount: financials.coverage.accountYearsPresent.length,
    supersededAccountsCount: financials.supersededAccounts.length,
    missingFinancialYearsCount: financials.coverage.accountYearsMissing.length,
    annualReturnCount: financials.coverage.annualReturnYearsPresent.length,
    missingAnnualReturnsCount: financials.coverage.annualReturnYearsMissing.length,
    findingsCountByStatus: countFindingsByStatus(findings),
  };

  return {
    ok: true,
    parseError: null,
    company,
    rawRecords: validation.rawRecords,
    normalizedRecords: validation.normalizedRecords,
    canonicalRecords: dedupe.canonicalRecords,
    rejectedRecords: validation.rejectedRecords,
    duplicates: dedupe.duplicates,
    financialSeries: financials.financialSeries,
    supersededAccounts: financials.supersededAccounts,
    coverage: financials.coverage,
    timeline: events.timeline,
    directorHistory: events.directorHistory,
    shareAllotments: events.shareAllotments,
    loanPairs: events.loanPairs,
    loanFilings: events.loanFilings,
    findings,
    metrics,
    narrative,
    stats,
  };
}
