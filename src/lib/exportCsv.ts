import type { FinancialYearRow } from './types.ts';

/**
 * Neutralizes CSV formula injection (Excel / LibreOffice / Google Sheets).
 * Prefixes string values starting with =, +, -, @, tab, or carriage return with a single quote.
 * Numeric values (including negative numbers like -310000) are formatted safely as plain numbers.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }

  let safe = value;
  if (/^[=+\-@\t\r]/.test(safe)) {
    safe = `'${safe}`;
  }

  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Exports the canonical normalized financial series as an RFC 4180 CSV string.
 * Missing financial values remain empty cells (never 0).
 */
export function buildFinancialSeriesCsv(
  companyName: string | null,
  series: FinancialYearRow[],
): string {
  const header = [
    'company',
    'financial_year',
    'status',
    'source_filing_id',
    'filed_date',
    'declared_unit',
    'revenue_inr',
    'profit_inr',
    'profit_margin_pct',
    'yoy_revenue_pct',
    'is_revised',
    'is_partial_year',
    'anomaly_flagged',
    'anomaly_codes',
    'annual_return_id',
    'shareholders',
  ];

  const rows = series.map((row) => [
    companyName ?? '',
    row.financialYear,
    row.status,
    row.canonicalAccount?.id ?? '',
    row.canonicalAccount?.filedDate ?? '',
    row.canonicalAccount?.unit ?? '',
    row.revenueInr,
    row.profitInr,
    row.profitMarginPct !== null ? Number(row.profitMarginPct.toFixed(4)) : null,
    row.yoyComparable && row.yoyRevenuePct !== null && !row.hasAnomalyWarning
      ? Number(row.yoyRevenuePct.toFixed(2))
      : null,
    Boolean(row.canonicalAccount?.isExplicitRevision),
    row.isPartialYear,
    row.hasAnomalyWarning,
    row.anomalyCodes.join('|'),
    row.annualReturn?.id ?? '',
    row.shareholders,
  ]);

  return [header, ...rows]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
