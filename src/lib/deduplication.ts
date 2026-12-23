import type { DataQualityFinding, DuplicateGroup, NormalizedFiling } from './types.ts';

export interface DeduplicationOutput {
  canonicalRecords: NormalizedFiling[];
  duplicates: DuplicateGroup[];
  findings: DataQualityFinding[];
}

/**
 * Produces a canonical JSON signature of a filing's semantic content
 * AFTER date and currency normalization. Excludes raw formatting fields.
 */
function semanticFingerprint(record: NormalizedFiling): Record<string, unknown> {
  const common: Record<string, unknown> = {
    id: record.id,
    form: record.form,
    filedDate: record.filedDate,
    financialYear: record.financialYear,
  };

  if (!record.isKnownForm) {
    return {
      ...common,
      rawPayload: stableSerialize(record.raw),
    };
  }

  switch (record.form) {
    case 'Accounts':
      return {
        ...common,
        revenueInr: record.revenueInr,
        profitInr: record.profitInr,
        note: record.note,
      };
    case 'Annual return':
      return { ...common, shareholders: record.shareholders };
    case 'Incorporation':
      return {
        ...common,
        directors: [...record.directors].sort(),
        capitalInr: record.capitalInr,
      };
    case 'Share allotment':
      return {
        ...common,
        shares: record.shares,
        raisedInr: record.raisedInr,
      };
    case 'Loan registered':
    case 'Loan repaid':
      return {
        ...common,
        lender: record.lender,
        amountInr: record.amountInr,
      };
    case 'Director joined':
    case 'Director left':
      return {
        ...common,
        name: record.name,
      };
  }
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerialize(obj[k])}`).join(',')}}`;
}

function findConflictingFields(records: NormalizedFiling[]): string[] {
  const fps = records.map(semanticFingerprint);
  const allKeys = new Set<string>();
  for (const fp of fps) {
    for (const key of Object.keys(fp)) {
      allKeys.add(key);
    }
  }
  const differing: string[] = [];
  for (const key of allKeys) {
    const serialized = new Set(fps.map((fp) => stableSerialize(fp[key])));
    if (serialized.size > 1) {
      differing.push(key);
    }
  }
  return differing.sort();
}

/**
 * Deduplicates filings by filing ID after normalization.
 * - Identical semantic content -> collapse to 1 canonical record (preferring ISO date format),
 *   preserve all raw records for auditability.
 * - Conflicting content sharing the same ID -> DO NOT silently overwrite;
 *   exclude ambiguous records from canonical calculations and report conflict.
 * - Unrelated same-day events with different IDs are never deduplicated.
 */
export function deduplicateFilings(records: NormalizedFiling[]): DeduplicationOutput {
  const groupsById = new Map<string, NormalizedFiling[]>();
  for (const record of records) {
    const existing = groupsById.get(record.id);
    if (existing) {
      existing.push(record);
    } else {
      groupsById.set(record.id, [record]);
    }
  }

  const canonicalRecords: NormalizedFiling[] = [];
  const duplicates: DuplicateGroup[] = [];
  const findings: DataQualityFinding[] = [];

  for (const [id, group] of groupsById.entries()) {
    if (group.length === 1) {
      const only = group[0];
      if (only) canonicalRecords.push(only);
      continue;
    }

    const conflictingFields = findConflictingFields(group);
    const rawDates = group.map((r) => r.rawFiled);

    if (conflictingFields.length === 0) {
      // Exact semantic duplicate after normalization: prefer ISO formatted entry if available.
      const preferred =
        group.find((r) => r.dateFormat === 'ISO_YYYY_MM_DD') ?? group[0] ?? null;
      if (preferred) {
        canonicalRecords.push(preferred);
      }

      duplicates.push({
        id,
        type: 'exact_semantic_duplicate',
        canonicalRecord: preferred,
        rawRecords: group,
        rawDates,
        conflictingFields: [],
      });

      findings.push({
        code: 'DUPLICATE_EXACT_COLLAPSED',
        category: 'resolved_duplicate_or_revision',
        severity: 'info',
        resolutionStatus: 'resolved',
        affectedFilingIds: [id],
        title: `Duplicate filing ${id} deduplicated`,
        explanation: `Filing ${id} appeared ${group.length} times with identical normalized content (raw dates: ${rawDates.map((d) => d ?? 'missing').join(', ')}). Retained once in canonical calculations.`,
        evidence: {
          duplicateCount: group.length,
          rawDates,
          financialYear: preferred?.financialYear ?? null,
          form: preferred?.form ?? null,
        },
        handlingDecision:
          'Collapsed identical records into one canonical record after date and currency normalization. Preserved all raw records in the audit trail.',
        remainingUncertainty: 'Why the source contained duplicate entries is not stated.',
      });
    } else {
      // Conflicting duplicate ID: do NOT silently pick one.
      duplicates.push({
        id,
        type: 'conflicting_duplicate',
        canonicalRecord: null,
        rawRecords: group,
        rawDates,
        conflictingFields,
      });

      findings.push({
        code: 'DUPLICATE_CONFLICTING_ID',
        category: 'unresolved_chronology_contradiction',
        severity: 'critical',
        resolutionStatus: 'unresolved',
        affectedFilingIds: [id],
        title: `Conflicting records share filing ID ${id}`,
        explanation: `${group.length} records share ID ${id} but differ in: ${conflictingFields.join(', ')}.`,
        evidence: {
          duplicateCount: group.length,
          conflictingFields,
          rawDates,
        },
        handlingDecision:
          'Excluded ambiguous conflicting records from canonical aggregations without silently overwriting either record. Preserved all conflicting evidence.',
        remainingUncertainty:
          'Which record accurately reflects the underlying filing cannot be determined from this dataset alone.',
      });
    }
  }

  // Keep canonical output stable in original array order
  canonicalRecords.sort((a, b) => a.rawIndex - b.rawIndex);

  return { canonicalRecords, duplicates, findings };
}
