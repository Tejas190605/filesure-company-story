export type CurrencyUnit = 'rupees' | 'lakhs' | 'crores';

export type KnownFilingForm =
  | 'Incorporation'
  | 'Accounts'
  | 'Annual return'
  | 'Share allotment'
  | 'Loan registered'
  | 'Loan repaid'
  | 'Director joined'
  | 'Director left';

export type DateFormatDetected = 'ISO_YYYY_MM_DD' | 'DMY_SLASH' | 'INVALID' | 'MISSING';

export type DataQualityCategory =
  | 'resolved_normalization'
  | 'resolved_duplicate_or_revision'
  | 'data_coverage_gap'
  | 'unresolved_financial_anomaly'
  | 'unresolved_chronology_contradiction'
  | 'informational_business_observation'
  | 'source_metadata_limitation';

export type FindingSeverity = 'info' | 'warning' | 'critical';

export type ResolutionStatus = 'resolved' | 'unresolved' | 'informational';

export interface DataQualityFinding {
  code: string;
  category: DataQualityCategory;
  severity: FindingSeverity;
  resolutionStatus: ResolutionStatus;
  affectedFilingIds: string[];
  title: string;
  explanation: string;
  evidence: Record<string, unknown>;
  handlingDecision: string;
  remainingUncertainty: string;
}

export interface RawFilingRecord {
  index: number;
  raw: Record<string, unknown>;
}

export interface NormalizedFilingBase {
  rawIndex: number;
  id: string;
  form: string;
  isKnownForm: boolean;
  rawFiled: string | null;
  filedDate: string | null; // YYYY-MM-DD (timezone-safe)
  dateFormat: DateFormatDetected;
  financialYear: string | null;
  financialYearIsNullLegitimate: boolean;
  raw: Record<string, unknown>;
}

export interface IncorporationFiling extends NormalizedFilingBase {
  form: 'Incorporation';
  directors: string[];
  capitalInr: number | null;
}

export interface AccountsFiling extends NormalizedFilingBase {
  form: 'Accounts';
  unit: CurrencyUnit;
  rawRevenue: number;
  rawProfit: number;
  revenueInr: number;
  profitInr: number;
  profitMarginPct: number | null;
  note: string | null;
  isExplicitRevision: boolean;
}

export interface AnnualReturnFiling extends NormalizedFilingBase {
  form: 'Annual return';
  shareholders: number | null;
}

export interface ShareAllotmentFiling extends NormalizedFilingBase {
  form: 'Share allotment';
  shares: number | null;
  raisedInr: number | null;
  impliedPricePerShareInr: number | null;
}

export interface LoanFiling extends NormalizedFilingBase {
  form: 'Loan registered' | 'Loan repaid';
  lender: string | null;
  amountInr: number | null;
}

export interface DirectorChangeFiling extends NormalizedFilingBase {
  form: 'Director joined' | 'Director left';
  name: string | null;
}

export interface UnknownFiling extends NormalizedFilingBase {
  isKnownForm: false;
}

export type NormalizedFiling =
  | IncorporationFiling
  | AccountsFiling
  | AnnualReturnFiling
  | ShareAllotmentFiling
  | LoanFiling
  | DirectorChangeFiling
  | UnknownFiling;

export interface RejectedRecord {
  rawIndex: number;
  id: string | null;
  form: string | null;
  reasons: string[];
  raw: unknown;
}

export interface DuplicateGroup {
  id: string;
  type: 'exact_semantic_duplicate' | 'conflicting_duplicate';
  canonicalRecord: NormalizedFiling | null;
  rawRecords: NormalizedFiling[];
  rawDates: Array<string | null>;
  conflictingFields: string[];
}

export interface RevisionDifference {
  revenueDeltaInr: number;
  revenueDeltaPct: number | null;
  profitDeltaInr: number;
  profitDeltaPct: number | null;
  marginDeltaPp: number | null;
}

export interface SupersededAccount {
  financialYear: string;
  superseded: AccountsFiling;
  replacedBy: AccountsFiling;
  diff: RevisionDifference;
}

export interface FinancialYearRow {
  financialYear: string;
  status: 'reported' | 'missing' | 'ambiguous';
  canonicalAccount: AccountsFiling | null;
  supersededAccounts: AccountsFiling[];
  ambiguousAccounts: AccountsFiling[];
  revenueInr: number | null;
  profitInr: number | null;
  profitMarginPct: number | null;
  yoyRevenueDeltaInr: number | null;
  yoyRevenuePct: number | null;
  yoyProfitDeltaInr: number | null;
  yoyComparable: boolean;
  yoyQualification: string | null;
  isPartialYear: boolean;
  partialYearDays: number | null;
  filingIntervalDays: number | null;
  hasAnomalyWarning: boolean;
  anomalyCodes: string[];
  annualReturn: AnnualReturnFiling | null;
  shareholders: number | null;
}

export interface FinancialYearCoverage {
  expectedYears: string[];
  accountYearsPresent: string[];
  accountYearsMissing: string[];
  annualReturnYearsPresent: string[];
  annualReturnYearsMissing: string[];
}

export interface DirectorHistoryEvent {
  filingId: string;
  date: string | null;
  event: 'initial' | 'joined' | 'left';
  names: string[];
  boardAfter: string[];
}

export interface DirectorHistory {
  initialDirectors: string[];
  events: DirectorHistoryEvent[];
  currentDirectors: string[];
}

export interface ShareAllotmentSummary {
  records: ShareAllotmentFiling[];
  totalSharesAllotted: number;
  totalRaisedInr: number;
  initialCapitalInr: number | null;
}

export type LoanPairStatus =
  | 'chronology_conflict'
  | 'matched_chronological_order'
  | 'unmatched_registration'
  | 'unmatched_repayment';

export interface LoanRecordPair {
  lender: string;
  amountInr: number;
  registration: LoanFiling | null;
  repayment: LoanFiling | null;
  status: LoanPairStatus;
  daysDifference: number | null; // repayment - registration
  explanation: string;
}

export interface FinancialSummaryMetrics {
  latestFinancialYear: string | null;
  latestFilingDate: string | null;
  latestRevenueInr: number | null;
  latestProfitInr: number | null;
  latestProfitMarginPct: number | null;
  latestFilingId: string | null;
  earliestReportedYear: string | null;
  reportedYearsCount: number;
  missingYearsCount: number;
  totalSharesAllotted: number;
  totalEquityRaisedInr: number;
  latestShareholders: number | null;
  latestShareholdersYear: string | null;
}

export interface CompanyInfo {
  name: string | null;
  note: string | null;
  incorporatedDate: string | null;
  initialCapitalInr: number | null;
}

export interface ProcessingStatistics {
  rawRecordCount: number;
  validatedRecordCount: number;
  rejectedRecordCount: number;
  uniqueFilingIdCount: number;
  canonicalRecordCount: number;
  duplicateGroupCount: number;
  conflictingDuplicateCount: number;
  distinctFilingTypes: string[];
  accountsRecordCount: number;
  canonicalFinancialYearsCount: number;
  supersededAccountsCount: number;
  missingFinancialYearsCount: number;
  annualReturnCount: number;
  missingAnnualReturnsCount: number;
  findingsCountByStatus: {
    resolved: number;
    unresolved: number;
    informational: number;
  };
}

export interface ProcessFilingsResult {
  ok: boolean;
  parseError: string | null;
  company: CompanyInfo;
  rawRecords: RawFilingRecord[];
  normalizedRecords: NormalizedFiling[];
  canonicalRecords: NormalizedFiling[];
  rejectedRecords: RejectedRecord[];
  duplicates: DuplicateGroup[];
  financialSeries: FinancialYearRow[];
  supersededAccounts: SupersededAccount[];
  coverage: FinancialYearCoverage;
  timeline: NormalizedFiling[];
  directorHistory: DirectorHistory;
  shareAllotments: ShareAllotmentSummary;
  loanPairs: LoanRecordPair[];
  loanFilings: LoanFiling[];
  findings: DataQualityFinding[];
  metrics: FinancialSummaryMetrics;
  narrative: string[];
  stats: ProcessingStatistics;
}
