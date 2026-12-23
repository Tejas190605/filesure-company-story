import { z } from 'zod';
import { convertToInr, isCurrencyUnit, isFiniteNumber } from './currency.ts';
import { isValidFinancialYear, parseFilingDate } from './dates.ts';
import type {
  AccountsFiling,
  AnnualReturnFiling,
  CompanyInfo,
  DataQualityFinding,
  DirectorChangeFiling,
  IncorporationFiling,
  LoanFiling,
  NormalizedFiling,
  RawFilingRecord,
  RejectedRecord,
  ShareAllotmentFiling,
  UnknownFiling,
} from './types.ts';

export const KNOWN_FILING_FORMS = new Set<string>([
  'Incorporation',
  'Accounts',
  'Annual return',
  'Share allotment',
  'Loan registered',
  'Loan repaid',
  'Director joined',
  'Director left',
]);

const EVENT_BASED_FORMS = new Set<string>([
  'Incorporation',
  'Share allotment',
  'Loan registered',
  'Loan repaid',
  'Director joined',
  'Director left',
]);

const TopLevelSchema = z
  .object({
    company: z.string().trim().min(1).optional(),
    note: z.string().optional(),
    filings: z.array(z.unknown()),
  })
  .passthrough();

const FILING_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export interface ValidationOutput {
  ok: boolean;
  parseError: string | null;
  company: CompanyInfo;
  rawRecords: RawFilingRecord[];
  normalizedRecords: NormalizedFiling[];
  rejectedRecords: RejectedRecord[];
  findings: DataQualityFinding[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function safeNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isExplicitRevisionNote(note: string | null): boolean {
  if (!note) return false;
  return /\brevised\b|\brestatement\b|\brestated\b|\bamended\b/i.test(note);
}

/**
 * Computes profit margin percentage safely.
 * Returns null if revenue is zero, negative, or non-finite.
 */
export function computeProfitMarginPct(revenueInr: number, profitInr: number): number | null {
  if (!Number.isFinite(revenueInr) || !Number.isFinite(profitInr)) return null;
  if (revenueInr <= 0) return null;
  return (profitInr / revenueInr) * 100;
}

export function validateInput(input: unknown): ValidationOutput {
  const findings: DataQualityFinding[] = [];
  const rawRecords: RawFilingRecord[] = [];
  const normalizedRecords: NormalizedFiling[] = [];
  const rejectedRecords: RejectedRecord[] = [];

  const emptyCompany: CompanyInfo = {
    name: null,
    note: null,
    incorporatedDate: null,
    initialCapitalInr: null,
  };

  let parsedInput: unknown = input;

  if (typeof input === 'string') {
    if (input.trim().length === 0) {
      return {
        ok: false,
        parseError: 'Input is empty.',
        company: emptyCompany,
        rawRecords,
        normalizedRecords,
        rejectedRecords,
        findings: [
          {
            code: 'INPUT_EMPTY',
            category: 'source_metadata_limitation',
            severity: 'warning',
            resolutionStatus: 'unresolved',
            affectedFilingIds: [],
            title: 'Empty input',
            explanation: 'No JSON content was provided to process.',
            evidence: {},
            handlingDecision: 'Returned an empty result without fabricating records.',
            remainingUncertainty: 'Source data must be supplied to analyze filings.',
          },
        ],
      };
    }
    try {
      parsedInput = JSON.parse(input) as unknown;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid JSON syntax.';
      return {
        ok: false,
        parseError: `Invalid JSON: ${message}`,
        company: emptyCompany,
        rawRecords,
        normalizedRecords,
        rejectedRecords,
        findings: [
          {
            code: 'INPUT_INVALID_JSON',
            category: 'source_metadata_limitation',
            severity: 'critical',
            resolutionStatus: 'unresolved',
            affectedFilingIds: [],
            title: 'Malformed JSON input',
            explanation: `The input could not be parsed as valid JSON (${message}).`,
            evidence: { error: message },
            handlingDecision: 'Stopped processing safely without crashing or executing content.',
            remainingUncertainty: 'File must be repaired or replaced with valid JSON.',
          },
        ],
      };
    }
  }

  const topResult = TopLevelSchema.safeParse(parsedInput);
  if (!topResult.success) {
    const issueMsg = topResult.error.issues
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join('; ');
    return {
      ok: false,
      parseError: `Invalid top-level schema: ${issueMsg}`,
      company: emptyCompany,
      rawRecords,
      normalizedRecords,
      rejectedRecords,
      findings: [
        {
          code: 'INPUT_INVALID_SCHEMA',
          category: 'source_metadata_limitation',
          severity: 'critical',
          resolutionStatus: 'unresolved',
          affectedFilingIds: [],
          title: 'Invalid top-level data structure',
          explanation: `Expected a JSON object containing a "filings" array (${issueMsg}).`,
          evidence: { validationError: issueMsg },
          handlingDecision: 'Stopped processing safely without throwing runtime errors.',
          remainingUncertainty: 'Input does not conform to the expected filings format.',
        },
      ],
    };
  }

  const top = topResult.data;
  const companyName = safeNonEmptyString(top.company);
  const companyNote = safeNonEmptyString(top.note);

  if (!companyName) {
    findings.push({
      code: 'COMPANY_NAME_MISSING',
      category: 'source_metadata_limitation',
      severity: 'warning',
      resolutionStatus: 'unresolved',
      affectedFilingIds: [],
      title: 'Company name missing',
      explanation: 'The top-level "company" field is missing or blank.',
      evidence: { company: top.company ?? null },
      handlingDecision: 'Proceeded with company name set to null.',
      remainingUncertainty: 'Entity identity cannot be confirmed from the top-level metadata.',
    });
  }

  const dmyNormalizedIds: Array<{ id: string; rawDate: string; normalized: string }> = [];
  const unknownFormIds: Array<{ id: string; form: string }> = [];

  for (let i = 0; i < top.filings.length; i += 1) {
    const rawItem = top.filings[i];
    const obj = asRecord(rawItem);
    if (!obj) {
      rejectedRecords.push({
        rawIndex: i,
        id: null,
        form: null,
        reasons: ['Filing record is not a JSON object.'],
        raw: rawItem,
      });
      continue;
    }

    rawRecords.push({ index: i, raw: obj });

    const id = safeNonEmptyString(obj.id);
    const form = safeNonEmptyString(obj.form);
    const reasons: string[] = [];

    if (!id || !FILING_ID_RE.test(id)) {
      reasons.push(id ? `Malformed filing id: "${id}".` : 'Missing filing id.');
    }
    if (!form) {
      reasons.push('Missing filing form type.');
    }

    const rawFiled = typeof obj.filed === 'string' ? obj.filed : null;
    const parsedDate = parseFilingDate(obj.filed);
    if (parsedDate.error) {
      reasons.push(parsedDate.error);
    }

    const rawFy = obj.financial_year;
    let normalizedFy: string | null = null;
    let financialYearIsNullLegitimate = false;

    if (rawFy === null || rawFy === undefined) {
      if (form && EVENT_BASED_FORMS.has(form)) {
        financialYearIsNullLegitimate = true;
      } else if (form === 'Accounts' || form === 'Annual return') {
        reasons.push(`Missing financial_year on periodic form "${form}".`);
      } else {
        financialYearIsNullLegitimate = true;
      }
    } else if (isValidFinancialYear(rawFy)) {
      normalizedFy = rawFy.trim();
    } else {
      reasons.push(`Invalid financial_year format: "${String(rawFy)}" (expected YYYY-YY).`);
    }

    if (reasons.length > 0 || !id || !form) {
      rejectedRecords.push({
        rawIndex: i,
        id,
        form,
        reasons,
        raw: obj,
      });
      continue;
    }

    if (parsedDate.format === 'DMY_SLASH' && rawFiled && parsedDate.normalized) {
      dmyNormalizedIds.push({
        id,
        rawDate: rawFiled,
        normalized: parsedDate.normalized,
      });
    }

    const isKnownForm = KNOWN_FILING_FORMS.has(form);
    const base = {
      rawIndex: i,
      id,
      form,
      isKnownForm,
      rawFiled,
      filedDate: parsedDate.normalized,
      dateFormat: parsedDate.format,
      financialYear: normalizedFy,
      financialYearIsNullLegitimate,
      raw: obj,
    };

    if (form === 'Accounts') {
      const acctReasons: string[] = [];
      if (!isCurrencyUnit(obj.unit)) {
        acctReasons.push(
          obj.unit === undefined || obj.unit === null
            ? 'Missing monetary unit on Accounts filing.'
            : `Unknown monetary unit: "${String(obj.unit)}" (expected rupees, lakhs, or crores).`,
        );
      }
      if (!isFiniteNumber(obj.revenue)) {
        acctReasons.push(
          obj.revenue === undefined || obj.revenue === null
            ? 'Missing revenue on Accounts filing.'
            : `Invalid non-numeric or non-finite revenue: "${String(obj.revenue)}".`,
        );
      }
      if (!isFiniteNumber(obj.profit)) {
        acctReasons.push(
          obj.profit === undefined || obj.profit === null
            ? 'Missing profit on Accounts filing.'
            : `Invalid non-numeric or non-finite profit: "${String(obj.profit)}".`,
        );
      }

      if (acctReasons.length > 0 || !isCurrencyUnit(obj.unit) || !isFiniteNumber(obj.revenue) || !isFiniteNumber(obj.profit)) {
        rejectedRecords.push({
          rawIndex: i,
          id,
          form,
          reasons: acctReasons,
          raw: obj,
        });
        continue;
      }

      const revenueInr = convertToInr(obj.revenue, obj.unit);
      const profitInr = convertToInr(obj.profit, obj.unit);
      const note = safeNonEmptyString(obj.note);

      const acct: AccountsFiling = {
        ...base,
        form: 'Accounts',
        unit: obj.unit,
        rawRevenue: obj.revenue,
        rawProfit: obj.profit,
        revenueInr,
        profitInr,
        profitMarginPct: computeProfitMarginPct(revenueInr, profitInr),
        note,
        isExplicitRevision: isExplicitRevisionNote(note),
      };
      normalizedRecords.push(acct);
      continue;
    }

    if (form === 'Incorporation') {
      const directors = Array.isArray(obj.directors)
        ? obj.directors.map(safeNonEmptyString).filter((d): d is string => d !== null)
        : [];
      const capitalInr = isFiniteNumber(obj.capital_inr) ? obj.capital_inr : null;
      const inc: IncorporationFiling = {
        ...base,
        form: 'Incorporation',
        directors,
        capitalInr,
      };
      normalizedRecords.push(inc);
      continue;
    }

    if (form === 'Annual return') {
      const shareholders =
        isFiniteNumber(obj.shareholders) && obj.shareholders >= 0 && Number.isInteger(obj.shareholders)
          ? obj.shareholders
          : null;
      const ar: AnnualReturnFiling = {
        ...base,
        form: 'Annual return',
        shareholders,
      };
      normalizedRecords.push(ar);
      continue;
    }

    if (form === 'Share allotment') {
      const shares = isFiniteNumber(obj.shares) && obj.shares >= 0 ? obj.shares : null;
      const raisedInr = isFiniteNumber(obj.raised_inr) && obj.raised_inr >= 0 ? obj.raised_inr : null;
      const impliedPricePerShareInr =
        shares !== null && shares > 0 && raisedInr !== null ? raisedInr / shares : null;
      const sa: ShareAllotmentFiling = {
        ...base,
        form: 'Share allotment',
        shares,
        raisedInr,
        impliedPricePerShareInr,
      };
      normalizedRecords.push(sa);
      continue;
    }

    if (form === 'Loan registered' || form === 'Loan repaid') {
      const lender = safeNonEmptyString(obj.lender);
      const amountInr = isFiniteNumber(obj.amount_inr) && obj.amount_inr >= 0 ? obj.amount_inr : null;
      const loan: LoanFiling = {
        ...base,
        form,
        lender,
        amountInr,
      };
      normalizedRecords.push(loan);
      continue;
    }

    if (form === 'Director joined' || form === 'Director left') {
      const name = safeNonEmptyString(obj.name);
      const dc: DirectorChangeFiling = {
        ...base,
        form,
        name,
      };
      normalizedRecords.push(dc);
      continue;
    }

    unknownFormIds.push({ id, form });
    const unknownRecord: UnknownFiling = {
      ...base,
      isKnownForm: false,
    };
    normalizedRecords.push(unknownRecord);
  }

  if (dmyNormalizedIds.length > 0) {
    findings.push({
      code: 'DATE_FORMAT_NORMALIZED',
      category: 'resolved_normalization',
      severity: 'info',
      resolutionStatus: 'resolved',
      affectedFilingIds: [...new Set(dmyNormalizedIds.map((d) => d.id))],
      title: 'Non-ISO date format normalized',
      explanation: `${dmyNormalizedIds.length} record(s) used DD/MM/YYYY instead of ISO YYYY-MM-DD and were normalized safely.`,
      evidence: { normalizedDates: dmyNormalizedIds },
      handlingDecision: 'Converted DD/MM/YYYY strings to ISO YYYY-MM-DD while preserving original raw strings.',
      remainingUncertainty: 'None for unambiguous calendar dates.',
    });
  }

  if (unknownFormIds.length > 0) {
    findings.push({
      code: 'UNKNOWN_FILING_FORM',
      category: 'source_metadata_limitation',
      severity: 'warning',
      resolutionStatus: 'unresolved',
      affectedFilingIds: unknownFormIds.map((u) => u.id),
      title: 'Unrecognized filing type(s) encountered',
      explanation: `${unknownFormIds.length} record(s) had a filing form type outside the supported schema and were preserved without financial aggregation.`,
      evidence: { unknownForms: unknownFormIds },
      handlingDecision: 'Retained in the normalized ledger as read-only events; excluded from financial calculations.',
      remainingUncertainty: 'Business meaning of custom filing types cannot be inferred automatically.',
    });
  }

  if (rejectedRecords.length > 0) {
    findings.push({
      code: 'RECORDS_REJECTED_VALIDATION',
      category: 'source_metadata_limitation',
      severity: 'warning',
      resolutionStatus: 'unresolved',
      affectedFilingIds: rejectedRecords
        .map((r) => r.id)
        .filter((id): id is string => id !== null),
      title: `${rejectedRecords.length} malformed record(s) excluded`,
      explanation: `${rejectedRecords.length} record(s) failed schema or value validation and were excluded from calculations without silently replacing values with zero.`,
      evidence: {
        rejected: rejectedRecords.map((r) => ({
          rawIndex: r.rawIndex,
          id: r.id,
          form: r.form,
          reasons: r.reasons,
        })),
      },
      handlingDecision: 'Quarantined invalid records while preserving all valid records.',
      remainingUncertainty: 'Malformed source records require upstream correction before inclusion.',
    });
  }

  return {
    ok: true,
    parseError: null,
    company: {
      name: companyName,
      note: companyNote,
      incorporatedDate: null,
      initialCapitalInr: null,
    },
    rawRecords,
    normalizedRecords,
    rejectedRecords,
    findings,
  };
}
