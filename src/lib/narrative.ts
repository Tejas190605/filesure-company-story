import { formatDisplayDate, formatInrCompact, formatPercent } from './format.ts';
import type {
  CompanyInfo,
  DataQualityFinding,
  DirectorHistory,
  FinancialSummaryMetrics,
  FinancialYearCoverage,
  LoanRecordPair,
  ShareAllotmentSummary,
} from './types.ts';

interface NarrativeInput {
  company: CompanyInfo;
  metrics: FinancialSummaryMetrics;
  coverage: FinancialYearCoverage;
  directorHistory: DirectorHistory;
  shareAllotments: ShareAllotmentSummary;
  loanPairs: LoanRecordPair[];
  findings: DataQualityFinding[];
}

/**
 * Generates a deterministic, plain-English summary derived strictly from processed data.
 * Does NOT invent causes, imply legal compliance/creditworthiness, or rate company health.
 */
export function buildBusinessNarrative(input: NarrativeInput): string[] {
  const {
    company,
    metrics,
    coverage,
    directorHistory,
    shareAllotments,
    loanPairs,
    findings,
  } = input;

  const paragraphs: string[] = [];
  const name = company.name ?? 'This company';

  // 1. Incorporation & initial setup
  if (company.incorporatedDate) {
    const capitalPart =
      company.initialCapitalInr !== null
        ? ` with initial reported capital of ${formatInrCompact(company.initialCapitalInr)}`
        : '';
    const directorPart =
      directorHistory.initialDirectors.length > 0
        ? ` and founding directors ${directorHistory.initialDirectors.join(', ')}`
        : '';
    paragraphs.push(
      `${name} was incorporated on ${formatDisplayDate(company.incorporatedDate)}${capitalPart}${directorPart}.`,
    );
  } else if (company.name) {
    paragraphs.push(`Summary for ${name} based on the supplied filing records.`);
  }

  // 2. Latest reported financials
  if (metrics.latestFinancialYear && metrics.latestRevenueInr !== null) {
    const profitText =
      metrics.latestProfitInr !== null
        ? `, profit of ${formatInrCompact(metrics.latestProfitInr)}`
        : '';
    const marginText =
      metrics.latestProfitMarginPct !== null
        ? ` (${formatPercent(metrics.latestProfitMarginPct, 2)} margin)`
        : '';
    const filedText = metrics.latestFilingDate
      ? ` (filed ${formatDisplayDate(metrics.latestFilingDate)})`
      : '';
    paragraphs.push(
      `In the latest reported financial year (FY ${metrics.latestFinancialYear}), the company reported revenue of ${formatInrCompact(metrics.latestRevenueInr)}${profitText}${marginText}${filedText}.`,
    );
  } else {
    paragraphs.push('No valid financial accounts are available in the supplied dataset.');
  }

  // 3. Equity funding & director transitions
  if (shareAllotments.records.length > 0 && shareAllotments.totalRaisedInr > 0) {
    paragraphs.push(
      `Equity allotment filings record ${formatInrCompact(shareAllotments.totalRaisedInr)} raised across ${shareAllotments.totalSharesAllotted.toLocaleString('en-IN')} shares; face value versus securities premium is not specified in the source.`,
    );
  }

  const directorChangeEvents = directorHistory.events.filter((e) => e.event !== 'initial');
  if (directorChangeEvents.length > 0) {
    const joined = directorChangeEvents
      .filter((e) => e.event === 'joined')
      .flatMap((e) => e.names);
    const left = directorChangeEvents
      .filter((e) => e.event === 'left')
      .flatMap((e) => e.names);
    const parts: string[] = [];
    if (left.length > 0) parts.push(`${left.join(', ')} departed`);
    if (joined.length > 0) parts.push(`${joined.join(', ')} joined`);
    paragraphs.push(
      `Board changes recorded in the dataset: ${parts.join(' and ')}. Based solely on the supplied filings, current directors are ${directorHistory.currentDirectors.join(', ') || 'none listed'}.`,
    );
  }

  // 4. Key limitations & unresolved items
  const limitations: string[] = [];
  if (coverage.accountYearsMissing.length > 0) {
    limitations.push(
      `accounts for FY ${coverage.accountYearsMissing.join(', FY ')} are absent from this dataset`,
    );
  }
  const hasFinancialAnomaly = findings.some((f) => f.category === 'unresolved_financial_anomaly');
  if (hasFinancialAnomaly) {
    limitations.push(
      'at least one financial year shows an unusually sharp revenue swing flagged as an unresolved anomaly (declared units retained unchanged)',
    );
  }
  const hasLoanConflict = loanPairs.some((p) => p.status === 'chronology_conflict');
  if (hasLoanConflict) {
    limitations.push(
      'loan registration and repayment dates conflict, so loan status cannot be established from the supplied data',
    );
  }
  if (coverage.annualReturnYearsMissing.length > 0) {
    limitations.push(
      `annual returns are absent for ${coverage.annualReturnYearsMissing.length} financial year(s)`,
    );
  }

  if (limitations.length > 0) {
    paragraphs.push(`Important data limitations: ${limitations.join('; ')}.`);
  }

  return paragraphs;
}
