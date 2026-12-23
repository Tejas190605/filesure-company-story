const INR_EXACT_FORMATTER = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const INR_DECIMAL_FORMATTER = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatInrExact(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) return '—';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const formatted = Number.isInteger(abs)
    ? INR_EXACT_FORMATTER.format(abs)
    : INR_DECIMAL_FORMATTER.format(abs);
  return `${sign}₹${formatted}`;
}

/**
 * Formats INR into compact Indian notation (Cr / L / exact ₹).
 */
export function formatInrCompact(amount: number | null, decimals = 2): string {
  if (amount === null || !Number.isFinite(amount)) return '—';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);

  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(decimals)} Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(decimals)} L`;
  }
  return formatInrExact(amount);
}

export function formatLakhs(amountInr: number | null, decimals = 2): string {
  if (amountInr === null || !Number.isFinite(amountInr)) return '—';
  const sign = amountInr < 0 ? '-' : '';
  return `${sign}₹${(Math.abs(amountInr) / 100_000).toFixed(decimals)} L`;
}

export function formatCrores(amountInr: number | null, decimals = 2): string {
  if (amountInr === null || !Number.isFinite(amountInr)) return '—';
  const sign = amountInr < 0 ? '-' : '';
  return `${sign}₹${(Math.abs(amountInr) / 10_000_000).toFixed(decimals)} Cr`;
}

export function formatPercent(value: number | null, decimals = 2, showSign = false): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatDisplayDate(isoDate: string | null): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = MONTHS_SHORT[monthIdx];
  if (!monthName) return isoDate;
  return `${day} ${monthName} ${year}`;
}

export function truncateText(value: string, maxLength = 80): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1)}…`;
}
