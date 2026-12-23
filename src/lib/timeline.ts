import { compareIsoDates, diffDaysIso } from './dates.ts';
import type {
  DataQualityFinding,
  DirectorChangeFiling,
  DirectorHistory,
  DirectorHistoryEvent,
  IncorporationFiling,
  LoanFiling,
  LoanRecordPair,
  NormalizedFiling,
  ShareAllotmentFiling,
  ShareAllotmentSummary,
} from './types.ts';

export interface EventsOutput {
  timeline: NormalizedFiling[];
  incorporatedDate: string | null;
  initialCapitalInr: number | null;
  directorHistory: DirectorHistory;
  shareAllotments: ShareAllotmentSummary;
  loanFilings: LoanFiling[];
  loanPairs: LoanRecordPair[];
  findings: DataQualityFinding[];
}

function isIncorporation(r: NormalizedFiling): r is IncorporationFiling {
  return r.form === 'Incorporation' && r.isKnownForm;
}

function isDirectorChange(r: NormalizedFiling): r is DirectorChangeFiling {
  return (r.form === 'Director joined' || r.form === 'Director left') && r.isKnownForm;
}

function isShareAllotment(r: NormalizedFiling): r is ShareAllotmentFiling {
  return r.form === 'Share allotment' && r.isKnownForm;
}

function isLoanFiling(r: NormalizedFiling): r is LoanFiling {
  return (r.form === 'Loan registered' || r.form === 'Loan repaid') && r.isKnownForm;
}

/**
 * Sorts canonical filings chronologically by normalized filedDate.
 * Uses stable tie-breaking (rawIndex) for same-day events.
 * Does NOT assume filing IDs are chronological.
 */
export function sortTimelineChronologically(records: NormalizedFiling[]): NormalizedFiling[] {
  return records.slice().sort((a, b) => {
    const cmp = compareIsoDates(a.filedDate, b.filedDate);
    if (cmp !== 0) return cmp;
    // Same-day events: keep leaving before joining if applicable, else original order
    return a.rawIndex - b.rawIndex;
  });
}

function detectRawOrderInversions(records: NormalizedFiling[]): number {
  const byRawIndex = records.slice().sort((a, b) => a.rawIndex - b.rawIndex);
  let inversions = 0;
  for (let i = 1; i < byRawIndex.length; i += 1) {
    const prev = byRawIndex[i - 1]!.filedDate;
    const curr = byRawIndex[i]!.filedDate;
    if (prev && curr && curr < prev) {
      inversions += 1;
    }
  }
  return inversions;
}

export function extractCompanyEvents(canonicalRecords: NormalizedFiling[]): EventsOutput {
  const findings: DataQualityFinding[] = [];
  const timeline = sortTimelineChronologically(canonicalRecords);

  const inversions = detectRawOrderInversions(canonicalRecords);
  if (inversions > 0) {
    findings.push({
      code: 'ARRAY_ORDER_NOT_CHRONOLOGICAL',
      category: 'resolved_normalization',
      severity: 'info',
      resolutionStatus: 'resolved',
      affectedFilingIds: [],
      title: 'Raw filing order differed from filing-date chronology',
      explanation: `Detected ${inversions} date inversion(s) in raw array order. Timeline views are sorted strictly by normalized filing date.`,
      evidence: { inversionCount: inversions },
      handlingDecision:
        'Sorted timeline chronologically by normalized YYYY-MM-DD filing date with stable same-day ordering.',
      remainingUncertainty: 'Filing IDs are not assumed to represent chronological order.',
    });
  }

  // Incorporation
  const incRecords = timeline.filter(isIncorporation);
  const firstInc = incRecords[0] ?? null;
  const incorporatedDate = firstInc?.filedDate ?? null;
  const initialCapitalInr = firstInc?.capitalInr ?? null;

  // Director history
  const initialDirectors = firstInc ? [...firstInc.directors] : [];
  const currentSet = new Set<string>(initialDirectors);
  const directorEvents: DirectorHistoryEvent[] = [];

  if (firstInc && initialDirectors.length > 0) {
    directorEvents.push({
      filingId: firstInc.id,
      date: firstInc.filedDate,
      event: 'initial',
      names: [...initialDirectors],
      boardAfter: [...currentSet],
    });
  }

  const directorChanges = timeline.filter(isDirectorChange);
  for (const dc of directorChanges) {
    if (!dc.name) continue;
    if (dc.form === 'Director left') {
      currentSet.delete(dc.name);
      directorEvents.push({
        filingId: dc.id,
        date: dc.filedDate,
        event: 'left',
        names: [dc.name],
        boardAfter: [...currentSet],
      });
    } else {
      currentSet.add(dc.name);
      directorEvents.push({
        filingId: dc.id,
        date: dc.filedDate,
        event: 'joined',
        names: [dc.name],
        boardAfter: [...currentSet],
      });
    }
  }

  const directorHistory: DirectorHistory = {
    initialDirectors,
    events: directorEvents,
    currentDirectors: [...currentSet],
  };

  // Share allotments
  const allotmentRecords = timeline.filter(isShareAllotment);
  const totalSharesAllotted = allotmentRecords.reduce((sum, r) => sum + (r.shares ?? 0), 0);
  const totalRaisedInr = allotmentRecords.reduce((sum, r) => sum + (r.raisedInr ?? 0), 0);

  if (allotmentRecords.length > 0) {
    findings.push({
      code: 'SHARE_ALLOTMENT_METADATA_LIMITED',
      category: 'source_metadata_limitation',
      severity: 'info',
      resolutionStatus: 'informational',
      affectedFilingIds: allotmentRecords.map((r) => r.id),
      title: 'Share allotment details do not specify face value vs premium',
      explanation: `Reported share allotment proceeds total ₹${totalRaisedInr.toLocaleString('en-IN')} across ${totalSharesAllotted.toLocaleString('en-IN')} shares. The dataset does not disclose face value vs securities premium, allottee identities, or updated total paid-up capital.`,
      evidence: {
        allotments: allotmentRecords.map((r) => ({
          id: r.id,
          filedDate: r.filedDate,
          shares: r.shares,
          raisedInr: r.raisedInr,
          impliedPricePerShareInr: r.impliedPricePerShareInr,
        })),
      },
      handlingDecision:
        'Reported allotment proceeds separately from initial incorporation capital without assuming total paid-up capital.',
      remainingUncertainty: 'Face value/premium split and investor identities are absent from the source.',
    });
  }

  // Loans — match potential pairs by lender (case-insensitive) + amountInr
  const loanFilings = timeline.filter(isLoanFiling);
  const regsByKey = new Map<string, LoanFiling[]>();
  const repsByKey = new Map<string, LoanFiling[]>();
  const loanKeys = new Set<string>();

  for (const loan of loanFilings) {
    const lenderKey = (loan.lender ?? 'unknown').trim().toLowerCase();
    const amountKey = loan.amountInr !== null ? String(loan.amountInr) : 'unknown';
    const key = `${lenderKey}|${amountKey}`;
    loanKeys.add(key);

    if (loan.form === 'Loan registered') {
      const list = regsByKey.get(key);
      if (list) list.push(loan);
      else regsByKey.set(key, [loan]);
    } else {
      const list = repsByKey.get(key);
      if (list) list.push(loan);
      else repsByKey.set(key, [loan]);
    }
  }

  const loanPairs: LoanRecordPair[] = [];

  for (const key of loanKeys) {
    const regs = regsByKey.get(key) ?? [];
    const reps = repsByKey.get(key) ?? [];
    const maxLen = Math.max(regs.length, reps.length);

    for (let i = 0; i < maxLen; i += 1) {
      const reg = regs[i] ?? null;
      const rep = reps[i] ?? null;
      const lender = reg?.lender ?? rep?.lender ?? 'Unknown lender';
      const amountInr = reg?.amountInr ?? rep?.amountInr ?? 0;

      if (reg && rep) {
        const daysDiff =
          reg.filedDate && rep.filedDate ? diffDaysIso(reg.filedDate, rep.filedDate) : null;

        if (daysDiff !== null && daysDiff < 0) {
          const daysEarlier = Math.abs(daysDiff);
          loanPairs.push({
            lender,
            amountInr,
            registration: reg,
            repayment: rep,
            status: 'chronology_conflict',
            daysDifference: daysDiff,
            explanation: `Potential match on lender (${lender}) and amount (₹${amountInr.toLocaleString('en-IN')}), but repayment (${rep.id}, ${rep.filedDate}) is dated ${daysEarlier} day(s) before registration (${reg.id}, ${reg.filedDate}). Loan status cannot be established from the supplied data.`,
          });

          findings.push({
            code: 'LOAN_CHRONOLOGY_CONFLICT',
            category: 'unresolved_chronology_contradiction',
            severity: 'critical',
            resolutionStatus: 'unresolved',
            affectedFilingIds: [reg.id, rep.id],
            title: `Contradictory loan chronology (${lender})`,
            explanation: `Repayment filing ${rep.id} (${rep.filedDate}) is dated ${daysEarlier} day(s) before registration filing ${reg.id} (${reg.filedDate}) for the same lender (${lender}) and amount (₹${amountInr.toLocaleString('en-IN')}).`,
            evidence: {
              lender,
              amountInr,
              registrationId: reg.id,
              registrationDate: reg.filedDate,
              repaymentId: rep.id,
              repaymentDate: rep.filedDate,
              daysDifference: daysDiff,
            },
            handlingDecision:
              'Preserved both records at their reported dates and marked loan status as unresolved. Did not declare the loan repaid, outstanding, or closed.',
            remainingUncertainty:
              'It cannot be determined from this dataset whether the records refer to the same loan, contain a date discrepancy, or involve delayed registration.',
          });
        } else {
          loanPairs.push({
            lender,
            amountInr,
            registration: reg,
            repayment: rep,
            status: 'matched_chronological_order',
            daysDifference: daysDiff,
            explanation: `Registration (${reg.id}, ${reg.filedDate}) precedes repayment (${rep.id}, ${rep.filedDate}) for matching lender (${lender}) and amount.`,
          });
        }
      } else if (reg) {
        loanPairs.push({
          lender,
          amountInr,
          registration: reg,
          repayment: null,
          status: 'unmatched_registration',
          daysDifference: null,
          explanation: `No matching repayment filing appears in the supplied dataset for ${reg.id}. This alone does not confirm whether the loan remains outstanding.`,
        });
      } else if (rep) {
        loanPairs.push({
          lender,
          amountInr,
          registration: null,
          repayment: rep,
          status: 'unmatched_repayment',
          daysDifference: null,
          explanation: `No matching registration filing appears in the supplied dataset for ${rep.id}.`,
        });
      }
    }
  }

  // Note legitimate null financial_year count as informational (NOT an error)
  const legitNullCount = timeline.filter((r) => r.financialYearIsNullLegitimate).length;
  if (legitNullCount > 0) {
    findings.push({
      code: 'EVENT_FILINGS_NULL_FY',
      category: 'informational_business_observation',
      severity: 'info',
      resolutionStatus: 'informational',
      affectedFilingIds: timeline
        .filter((r) => r.financialYearIsNullLegitimate)
        .map((r) => r.id),
      title: 'Event-based filings carry legitimate null financial year',
      explanation: `${legitNullCount} event-based filing(s) have financial_year: null because they represent point-in-time events rather than annual financial periods.`,
      evidence: { count: legitNullCount },
      handlingDecision:
        'Classified null financial_year on event-based forms as legitimate schema design, not missing data.',
      remainingUncertainty: 'None.',
    });
  }

  return {
    timeline,
    incorporatedDate,
    initialCapitalInr,
    directorHistory,
    shareAllotments: {
      records: allotmentRecords,
      totalSharesAllotted,
      totalRaisedInr,
      initialCapitalInr,
    },
    loanFilings,
    loanPairs,
    findings,
  };
}
