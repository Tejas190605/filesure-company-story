import type { CurrencyUnit } from './types.ts';

export const UNIT_MULTIPLIERS: Readonly<Record<CurrencyUnit, number>> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};

const UNIT_ZEROS: Readonly<Record<CurrencyUnit, number>> = {
  rupees: 0,
  lakhs: 5,
  crores: 7,
};

export function isCurrencyUnit(value: unknown): value is CurrencyUnit {
  return value === 'rupees' || value === 'lakhs' || value === 'crores';
}

/**
 * Converts a finite decimal number in a declared Indian monetary unit into INR
 * using decimal string scaling to avoid floating-point artifacts (e.g. 19.83 * 1e5).
 */
export function convertToInr(value: number, unit: CurrencyUnit): number {
  if (!Number.isFinite(value)) {
    throw new Error(`Monetary value must be finite, received: ${String(value)}`);
  }
  if (value === 0) return 0;

  const isNegative = value < 0;
  const absStr = Math.abs(value).toString();

  // Handle scientific notation if encountered (e.g., 1e-7 or 2.5e8)
  if (absStr.includes('e') || absStr.includes('E')) {
    const scaled = value * UNIT_MULTIPLIERS[unit];
    return Math.round(scaled * 100) / 100;
  }

  const [intPart = '0', fracPart = ''] = absStr.split('.');
  const shift = UNIT_ZEROS[unit];
  const digits = `${intPart}${fracPart}`;

  let resultStr: string;
  if (fracPart.length <= shift) {
    resultStr = digits + '0'.repeat(shift - fracPart.length);
  } else {
    const splitPos = intPart.length + shift;
    resultStr = `${digits.slice(0, splitPos)}.${digits.slice(splitPos)}`;
  }

  const num = Number(resultStr);
  return isNegative ? -num : num;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
