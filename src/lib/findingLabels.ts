import type { DataQualityCategory, DataQualityFinding } from './types.ts';

export type UserFacingBucket =
  | 'requires_verification'
  | 'missing_information'
  | 'corrected_during_processing'
  | 'additional_observations';

export interface BucketMeta {
  key: UserFacingBucket;
  label: string;
  description: string;
}

export const USER_FACING_BUCKETS: readonly BucketMeta[] = [
  {
    key: 'requires_verification',
    label: 'Requires verification',
    description: 'Conflicting records or unusual values that cannot be resolved from this file alone.',
  },
  {
    key: 'missing_information',
    label: 'Missing information',
    description: 'Periods or returns absent from the supplied dataset. Absence does not prove non-compliance.',
  },
  {
    key: 'corrected_during_processing',
    label: 'Corrected during processing',
    description: 'Deterministic normalization, duplicate collapse, and explicit revision selection.',
  },
  {
    key: 'additional_observations',
    label: 'Additional observations',
    description: 'Normal business outcomes, structural nulls, or metadata notes — not data errors.',
  },
] as const;

export function bucketForFinding(finding: DataQualityFinding): UserFacingBucket {
  const cat: DataQualityCategory = finding.category;
  if (cat === 'unresolved_financial_anomaly' || cat === 'unresolved_chronology_contradiction') {
    return 'requires_verification';
  }
  if (cat === 'data_coverage_gap') {
    return 'missing_information';
  }
  if (cat === 'resolved_normalization' || cat === 'resolved_duplicate_or_revision') {
    return 'corrected_during_processing';
  }
  return 'additional_observations';
}

export function findingWhyItMatters(finding: DataQualityFinding): string {
  switch (finding.code) {
    case 'LOAN_CHRONOLOGY_CONFLICT':
      return 'Declaring a loan repaid or outstanding when repayment predates registration would misstate borrowing status.';
    case 'SHARP_REVENUE_DROP':
      return 'An abrupt drop changes the apparent revenue trajectory and can distort multi-year comparisons if unflagged.';
    case 'SHARP_REVENUE_RISE':
      return 'Following an anomalous prior year, the headline percentage increase must not be read as confirmed business growth.';
    case 'DUPLICATE_EXACT_COLLAPSED':
      return 'Counting both copies would double-count that filing in totals and charts.';
    case 'DUPLICATE_CONFLICTING_ID':
      return 'Silently picking one conflicting record would hide material disagreement in the source data.';
    case 'DATE_FORMAT_NORMALIZED':
      return 'Mixed date formats break chronological sorting and deduplication if left unnormalized.';
    case 'CURRENCY_UNITS_NORMALIZED':
      return 'Plotting rupees, lakhs, and crores on one axis without conversion makes figures completely incomparable.';
    case 'ACCOUNTS_REVISED_SUPERSEDED':
      return 'Using outdated accounts or summing both versions would misstate the financial year.';
    case 'ACCOUNTS_MULTIPLE_AMBIGUOUS':
      return 'Guessing which filing is authoritative without explicit revision evidence risks presenting the wrong figures.';
    case 'ARRAY_ORDER_NOT_CHRONOLOGICAL':
      return 'Displaying records in raw array order makes events appear to jump backwards in time.';
    case 'COVERAGE_MISSING_ACCOUNTS':
      return 'Treating an absent year as zero would falsely imply zero business activity or a shutdown.';
    case 'COVERAGE_MISSING_ANNUAL_RETURNS':
      return 'Shareholder counts cannot be tracked continuously for years without supplied annual returns.';
    case 'FILING_INTERVAL_OUTLIER':
      return 'Grouping accounts by filing date instead of financial year would shift the fiscal period forward.';
    case 'PARTIAL_FIRST_YEAR_BASE':
      return 'Comparing a full 12-month year against a partial startup year exaggerates percentage growth.';
    case 'REPORTED_LOSS_YEAR':
      return 'Losses are important business context for understanding profitability over time.';
    case 'EVENT_FILINGS_NULL_FY':
      return 'Mistaking structural null values for missing data would hide key corporate events.';
    case 'SHARE_ALLOTMENT_METADATA_LIMITED':
      return 'Total proceeds raised cannot be assumed equal to paid-up share capital without face value and premium details.';
    default:
      return 'Transparent reporting ensures every figure and limitation can be verified against the source file.';
  }
}
