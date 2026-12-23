import type { DataQualityFinding, FinancialYearRow } from './types.ts';

/**
 * Thresholds for explainable, deterministic anomaly heuristics.
 * These are statistical flags — NOT definitive accounting conclusions.
 */
const SHARP_DROP_RATIO = 0.2; // Current revenue <= 20% of prior year (-80% or worse)
const SHARP_RISE_RATIO = 5.0; // Current revenue >= 5x prior year (+400% or more)
const MARGIN_COMPARABILITY_PP = 5.0; // Within 5 percentage points of neighbouring margin
const FILING_INTERVAL_OUTLIER_DAYS = 45; // >= 45 days longer than median filing interval

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? null;
  }
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/**
 * Applies generic, deterministic anomaly detection across any company's financial series.
 * Does NOT hardcode specific filing IDs or financial years.
 * Does NOT modify canonical INR figures.
 */
export function detectFinancialAnomalies(
  series: FinancialYearRow[],
): DataQualityFinding[] {
  const findings: DataQualityFinding[] = [];

  // 1. Detect extreme revenue discontinuities between consecutive reported years
  for (let i = 1; i < series.length; i += 1) {
    const prev = series[i - 1]!;
    const curr = series[i]!;
    const next = i + 1 < series.length ? series[i + 1]! : null;

    if (
      prev.status !== 'reported' ||
      curr.status !== 'reported' ||
      prev.revenueInr === null ||
      curr.revenueInr === null ||
      prev.revenueInr <= 0
    ) {
      continue;
    }

    const ratio = curr.revenueInr / prev.revenueInr;

    // Skip partial-year base effects when flagging sharp *rises* from startup stub year
    const isRiseFromPartialBase = prev.isPartialYear && ratio >= SHARP_RISE_RATIO;
    if (isRiseFromPartialBase) {
      findings.push({
        code: 'PARTIAL_FIRST_YEAR_BASE',
        category: 'informational_business_observation',
        severity: 'info',
        resolutionStatus: 'informational',
        affectedFilingIds: [
          prev.canonicalAccount?.id ?? '',
          curr.canonicalAccount?.id ?? '',
        ].filter(Boolean),
        title: `Growth from partial first year (FY ${prev.financialYear})`,
        explanation: `FY ${prev.financialYear} covered only ${prev.partialYearDays ?? 'part of'} days from incorporation, so the FY ${curr.financialYear} YoY revenue change (+${(((ratio - 1) * 100)).toFixed(1)}%) compares a full year against a partial base year.`,
        evidence: {
          priorYear: prev.financialYear,
          priorYearDays: prev.partialYearDays,
          currentYear: curr.financialYear,
          yoyRevenuePct: curr.yoyRevenuePct,
        },
        handlingDecision:
          'Preserved official reported figures without annualizing and added a comparability qualification.',
        remainingUncertainty: 'Exact date commercial operations started after incorporation is not recorded.',
      });
      continue;
    }

    if (ratio <= SHARP_DROP_RATIO) {
      const marginBroadlyComparable =
        curr.profitMarginPct !== null &&
        prev.profitMarginPct !== null &&
        Math.abs(curr.profitMarginPct - prev.profitMarginPct) <= MARGIN_COMPARABILITY_PP;

      const possibleUnitMismatch =
        curr.canonicalAccount !== null &&
        prev.canonicalAccount !== null &&
        curr.canonicalAccount.unit !== prev.canonicalAccount.unit &&
        marginBroadlyComparable;

      const hundredXRebound =
        next !== null &&
        next.status === 'reported' &&
        next.revenueInr !== null &&
        curr.revenueInr > 0 &&
        next.revenueInr / curr.revenueInr >= SHARP_RISE_RATIO;

      const affectedIds = [curr.canonicalAccount?.id].filter((x): x is string => Boolean(x));

      curr.hasAnomalyWarning = true;
      curr.anomalyCodes.push('SHARP_REVENUE_DROP');
      if (curr.yoyComparable) {
        curr.yoyQualification =
          'Unusually sharp revenue decline flagged for review; declared figures retained unchanged.';
      }

      findings.push({
        code: 'SHARP_REVENUE_DROP',
        category: 'unresolved_financial_anomaly',
        severity: 'critical',
        resolutionStatus: 'unresolved',
        affectedFilingIds: affectedIds,
        title: `Unusually sharp revenue drop in FY ${curr.financialYear}`,
        explanation: `FY ${curr.financialYear} revenue (₹${curr.revenueInr.toLocaleString('en-IN')}, declared in ${curr.canonicalAccount?.unit ?? 'unknown'}) fell ${Math.abs((ratio - 1) * 100).toFixed(2)}% versus FY ${prev.financialYear} (₹${prev.revenueInr.toLocaleString('en-IN')}).${marginBroadlyComparable ? ` However, its profit margin (${curr.profitMarginPct?.toFixed(2)}%) remained broadly comparable to FY ${prev.financialYear} (${prev.profitMarginPct?.toFixed(2)}%).` : ''}${possibleUnitMismatch || hundredXRebound ? ' A unit-label mismatch (e.g. lakhs vs crores) is one possible explanation, but this hypothesis is unverified.' : ''}`,
        evidence: {
          financialYear: curr.financialYear,
          filingId: curr.canonicalAccount?.id ?? null,
          declaredUnit: curr.canonicalAccount?.unit ?? null,
          rawRevenue: curr.canonicalAccount?.rawRevenue ?? null,
          rawProfit: curr.canonicalAccount?.rawProfit ?? null,
          revenueInr: curr.revenueInr,
          profitInr: curr.profitInr,
          profitMarginPct: curr.profitMarginPct,
          priorYear: prev.financialYear,
          priorRevenueInr: prev.revenueInr,
          priorUnit: prev.canonicalAccount?.unit ?? null,
          priorMarginPct: prev.profitMarginPct,
          ratioToPriorYear: ratio,
          possibleUnitLabelHypothesis: possibleUnitMismatch || hundredXRebound,
          illustrativeIfCroresRevenueInr:
            curr.canonicalAccount?.unit === 'lakhs'
              ? curr.canonicalAccount.rawRevenue * 10_000_000
              : null,
          illustrativeIfCroresProfitInr:
            curr.canonicalAccount?.unit === 'lakhs'
              ? curr.canonicalAccount.rawProfit * 10_000_000
              : null,
        },
        handlingDecision:
          'Retained officially declared INR values unchanged in canonical metrics, charts, and summaries. Flagged as an unresolved anomaly without multiplying by 100.',
        remainingUncertainty:
          'Cannot determine from this JSON alone whether the drop reflects a real business contraction or a unit-label discrepancy in the source record.',
      });
    } else if (ratio >= SHARP_RISE_RATIO) {
      const followsAnomalousDrop = prev.hasAnomalyWarning;
      const affectedIds = [curr.canonicalAccount?.id].filter((x): x is string => Boolean(x));

      curr.hasAnomalyWarning = true;
      curr.anomalyCodes.push('SHARP_REVENUE_RISE');
      curr.yoyQualification = followsAnomalousDrop
        ? `Prior year (FY ${prev.financialYear}) is flagged as an unresolved anomaly; this YoY percentage should not be read as confirmed business growth.`
        : 'Unusually large YoY revenue increase flagged for context.';

      findings.push({
        code: 'SHARP_REVENUE_RISE',
        category: 'unresolved_financial_anomaly',
        severity: 'warning',
        resolutionStatus: 'unresolved',
        affectedFilingIds: affectedIds,
        title: `Unusually sharp revenue increase in FY ${curr.financialYear}`,
        explanation: `FY ${curr.financialYear} revenue (₹${curr.revenueInr.toLocaleString('en-IN')}) is ${ratio.toFixed(2)}× FY ${prev.financialYear} (₹${prev.revenueInr.toLocaleString('en-IN')}).${followsAnomalousDrop ? ` Because FY ${prev.financialYear} is flagged for a possible unit-label discrepancy, this apparent rebound cannot be treated as confirmed business growth.` : ''}`,
        evidence: {
          financialYear: curr.financialYear,
          filingId: curr.canonicalAccount?.id ?? null,
          revenueInr: curr.revenueInr,
          priorYear: prev.financialYear,
          priorRevenueInr: prev.revenueInr,
          multipleOfPriorYear: ratio,
          priorYearFlaggedAnomaly: followsAnomalousDrop,
        },
        handlingDecision:
          'Retained officially declared INR values and qualified the YoY growth interpretation so it is not presented as confirmed organic growth.',
        remainingUncertainty: followsAnomalousDrop
          ? `True YoY growth depends on verifying the declared unit of FY ${prev.financialYear}.`
          : 'Underlying operational driver is not stated in the supplied filings.',
      });
    }
  }

  // 2. Detect unusually long filing intervals among original (non-revised) accounts
  // Explicitly revised accounts are excluded so a later revision date is not treated as an original filing delay.
  const originalAccountsRows = series.filter(
    (r) =>
      r.status === 'reported' &&
      r.filingIntervalDays !== null &&
      !(r.canonicalAccount?.isExplicitRevision),
  );
  const intervals = originalAccountsRows.map((r) => r.filingIntervalDays!);

  if (intervals.length >= 3) {
    const med = median(intervals);
    if (med !== null) {
      for (const row of originalAccountsRows) {
        if (
          row.filingIntervalDays !== null &&
          row.filingIntervalDays - med >= FILING_INTERVAL_OUTLIER_DAYS
        ) {
          findings.push({
            code: 'FILING_INTERVAL_OUTLIER',
            category: 'informational_business_observation',
            severity: 'info',
            resolutionStatus: 'informational',
            affectedFilingIds: row.canonicalAccount ? [row.canonicalAccount.id] : [],
            title: `Unusually long filing interval for FY ${row.financialYear}`,
            explanation: `FY ${row.financialYear} accounts (${row.canonicalAccount?.id ?? 'unknown'}) were filed ${row.filingIntervalDays} days after financial year-end (${row.canonicalAccount?.filedDate ?? 'unknown'}), compared with a median of ${Math.round(med)} days across original supplied accounts. This observation does not indicate legal lateness or non-compliance.`,
            evidence: {
              financialYear: row.financialYear,
              filingId: row.canonicalAccount?.id ?? null,
              filedDate: row.canonicalAccount?.filedDate ?? null,
              intervalDays: row.filingIntervalDays,
              medianIntervalDays: Math.round(med),
              revisedAccountsExcluded: true,
            },
            handlingDecision:
              'Indexed the accounts by financial_year (not filing date), excluded explicitly revised accounts from the original-filing median, and surfaced the longer interval neutrally.',
            remainingUncertainty: 'The reason for the longer filing interval is not disclosed in the dataset.',
          });
        }
      }
    }
  }

  // 3. Note negative profit years as legitimate business observations (NOT errors)
  for (const row of series) {
    if (row.status === 'reported' && row.profitInr !== null && row.profitInr < 0) {
      findings.push({
        code: 'REPORTED_LOSS_YEAR',
        category: 'informational_business_observation',
        severity: 'info',
        resolutionStatus: 'informational',
        affectedFilingIds: row.canonicalAccount ? [row.canonicalAccount.id] : [],
        title: `Reported loss in FY ${row.financialYear}`,
        explanation: `FY ${row.financialYear} reported a negative profit of ₹${row.profitInr.toLocaleString('en-IN')} (${row.profitMarginPct !== null ? `${row.profitMarginPct.toFixed(2)}% margin` : 'margin unavailable'}). Losses are legitimate business outcomes, not data errors.`,
        evidence: {
          financialYear: row.financialYear,
          revenueInr: row.revenueInr,
          profitInr: row.profitInr,
          profitMarginPct: row.profitMarginPct,
        },
        handlingDecision: 'Retained exact negative profit and calculated margin accurately.',
        remainingUncertainty: 'Underlying cause of the loss is not disclosed in the supplied filings.',
      });
    }
  }

  return findings;
}
