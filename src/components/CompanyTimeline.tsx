import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { dateToFinancialYear } from '../lib/dates.ts';
import { formatDisplayDate, formatInrCompact, formatPercent } from '../lib/format.ts';
import type { FinancialYearRow, NormalizedFiling, ProcessFilingsResult } from '../lib/types.ts';

interface CompanyTimelineProps {
  result: ProcessFilingsResult;
  onInspectFiling: (id: string) => void;
}

interface TimelineYearGroup {
  fy: string;
  financialRow: FinancialYearRow | null;
  events: NormalizedFiling[];
  headline: string;
  badges: Array<{ label: string; tone: 'neutral' | 'accent' | 'warning' | 'negative' }>;
}

const PAGE_SIZE = 12;

function buildHeadline(row: FinancialYearRow | null, events: NormalizedFiling[]): string {
  const parts: string[] = [];
  const hasInc = events.some((e) => e.form === 'Incorporation');
  const hasAllotment = events.some((e) => e.form === 'Share allotment');
  const hasDirectorChange = events.some(
    (e) => e.form === 'Director joined' || e.form === 'Director left',
  );
  const hasLoan = events.some((e) => e.form === 'Loan registered' || e.form === 'Loan repaid');

  if (hasInc) parts.push('Company incorporated');
  if (hasAllotment) parts.push('Equity allotment recorded');
  if (hasDirectorChange) parts.push('Board leadership changed');
  if (hasLoan) parts.push('Loan filing dated this year');

  if (row?.status === 'missing') {
    parts.push('No accounts supplied for this year');
  } else if (row?.hasAnomalyWarning && row.anomalyCodes.includes('SHARP_REVENUE_DROP')) {
    parts.push(`Revenue ${formatInrCompact(row.revenueInr)} (flagged anomaly)`);
  } else if (row?.status === 'reported' && row.revenueInr !== null) {
    const profText =
      row.profitInr !== null && row.profitInr < 0
        ? `loss of ${formatInrCompact(Math.abs(row.profitInr))}`
        : row.profitInr !== null
          ? `profit of ${formatInrCompact(row.profitInr)}`
          : '';
    parts.push(
      `Reported ${formatInrCompact(row.revenueInr)} revenue${profText ? `, ${profText}` : ''}`,
    );
  }

  return parts.length > 0 ? parts.join(' · ') : 'Filing activity recorded';
}

function eventSummary(event: NormalizedFiling): string {
  if (!event.isKnownForm) return `Unrecognized filing type (${event.form})`;
  switch (event.form) {
    case 'Incorporation':
      return `Incorporated with ${event.capitalInr !== null ? formatInrCompact(event.capitalInr) : 'unspecified'} initial capital${event.directors.length > 0 ? `; founding directors: ${event.directors.join(', ')}` : ''}.`;
    case 'Accounts':
      return `FY ${event.financialYear} accounts: ${formatInrCompact(event.revenueInr)} revenue, ${formatInrCompact(event.profitInr)} profit (${formatPercent(event.profitMarginPct)} margin), declared in ${event.unit}${event.note ? ` · ${event.note}` : ''}.`;
    case 'Annual return':
      return `FY ${event.financialYear} annual return: ${event.shareholders ?? 'unspecified'} shareholders.`;
    case 'Share allotment':
      return `Allotted ${event.shares?.toLocaleString('en-IN') ?? '—'} shares, raising ${formatInrCompact(event.raisedInr)}${event.impliedPricePerShareInr !== null ? ` (implied ₹${event.impliedPricePerShareInr.toLocaleString('en-IN')}/share)` : ''}.`;
    case 'Director left':
      return `${event.name ?? 'Director'} left the board.`;
    case 'Director joined':
      return `${event.name ?? 'Director'} joined the board.`;
    case 'Loan registered':
      return `Loan registered with ${event.lender ?? 'unknown lender'} for ${formatInrCompact(event.amountInr)}.`;
    case 'Loan repaid':
      return `Loan repayment record for ${event.lender ?? 'unknown lender'} (${formatInrCompact(event.amountInr)}).`;
  }
}

function badgeClass(tone: TimelineYearGroup['badges'][number]['tone']): string {
  switch (tone) {
    case 'accent':
      return 'border-accent/25 bg-accent-soft text-accent';
    case 'warning':
      return 'border-warning/30 bg-warning-soft text-warning';
    case 'negative':
      return 'border-negative/25 bg-negative-soft text-negative';
    default:
      return 'border-line bg-surface-subtle text-ink-muted';
  }
}

export function CompanyTimeline({ result, onInspectFiling }: CompanyTimelineProps) {
  const [expandedFy, setExpandedFy] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const groups: TimelineYearGroup[] = useMemo(() => {
    const eventsByFy = new Map<string, NormalizedFiling[]>();

    for (const ev of result.timeline) {
      // Event-based filings map by their filing date's Indian FY for narrative grouping only;
      // periodic filings stay strictly in their declared financialYear.
      const fy =
        ev.financialYear ?? (ev.filedDate ? dateToFinancialYear(ev.filedDate) : null) ?? 'Unknown';
      const list = eventsByFy.get(fy);
      if (list) list.push(ev);
      else eventsByFy.set(fy, [ev]);
    }

    const rowByFy = new Map<string, FinancialYearRow>();
    for (const row of result.financialSeries) {
      rowByFy.set(row.financialYear, row);
    }

    const allFys = [...new Set([...rowByFy.keys(), ...eventsByFy.keys()])].sort();

    return allFys.map((fy) => {
      const financialRow = rowByFy.get(fy) ?? null;
      const events = eventsByFy.get(fy) ?? [];
      const badges: TimelineYearGroup['badges'] = [];

      if (financialRow?.status === 'missing') {
        badges.push({ label: 'Accounts missing', tone: 'warning' });
      }
      if (financialRow?.canonicalAccount?.isExplicitRevision) {
        badges.push({ label: 'Revised accounts', tone: 'accent' });
      }
      if (financialRow?.hasAnomalyWarning) {
        badges.push({ label: 'Unusual change flagged', tone: 'warning' });
      }
      if (financialRow?.profitInr !== null && (financialRow?.profitInr ?? 0) < 0) {
        badges.push({ label: 'Reported loss', tone: 'negative' });
      }
      if (events.some((e) => e.form === 'Incorporation' || e.form === 'Share allotment')) {
        badges.push({ label: 'Capital', tone: 'accent' });
      }
      if (events.some((e) => e.form === 'Director joined' || e.form === 'Director left')) {
        badges.push({ label: 'Leadership', tone: 'neutral' });
      }
      if (events.some((e) => e.form === 'Loan registered' || e.form === 'Loan repaid')) {
        badges.push({ label: 'Loan record', tone: 'warning' });
      }

      return {
        fy,
        financialRow,
        events,
        headline: buildHeadline(financialRow, events),
        badges,
      };
    });
  }, [result.financialSeries, result.timeline]);

  const totalPages = Math.max(1, Math.ceil(groups.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageGroups = groups.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  if (groups.length === 0) {
    return null;
  }

  return (
    <section id="timeline" aria-labelledby="timeline-heading" className="scroll-mt-32">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="timeline-heading" className="text-lg font-semibold text-ink">
            Year-by-year company journey
          </h2>
          <p className="mt-0.5 text-xs text-ink-subtle">
            Grouped by Indian financial year (Apr–Mar). Individual filing dates are shown separately
            inside each year.
          </p>
        </div>
        {totalPages > 1 && (
          <span className="text-xs text-ink-subtle tabular-nums">
            Page {safePage + 1} of {totalPages} ({groups.length} years)
          </span>
        )}
      </div>

      <ol className="relative space-y-3 border-l border-line-strong pl-5 sm:pl-6">
        {pageGroups.map((group) => {
          const isOpen = expandedFy === group.fy;
          const isMissing = group.financialRow?.status === 'missing';

          return (
            <li key={group.fy} className="relative">
              <span
                aria-hidden="true"
                className={`absolute -left-[25px] top-4 h-2.5 w-2.5 rounded-full border-2 sm:-left-[29px] ${
                  isMissing
                    ? 'border-warning bg-canvas'
                    : group.financialRow?.hasAnomalyWarning
                      ? 'border-warning bg-warning'
                      : 'border-accent bg-surface'
                }`}
              />

              <div className="rounded-lg border border-line bg-surface">
                <button
                  type="button"
                  onClick={() => setExpandedFy(isOpen ? null : group.fy)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-subtle/50 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        {group.fy === 'Unknown' ? 'Undated events' : `FY ${group.fy}`}
                      </span>
                      {group.badges.map((b) => (
                        <span
                          key={b.label}
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${badgeClass(b.tone)}`}
                        >
                          {b.label}
                        </span>
                      ))}
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">{group.headline}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {group.financialRow?.status === 'reported' &&
                      group.financialRow.revenueInr !== null && (
                        <div className="hidden text-right text-xs tabular-nums sm:block">
                          <span className="block font-semibold text-ink">
                            {formatInrCompact(group.financialRow.revenueInr)}
                          </span>
                          <span
                            className={`block text-[11px] ${
                              group.financialRow.profitInr !== null &&
                              group.financialRow.profitInr < 0
                                ? 'text-negative'
                                : 'text-ink-subtle'
                            }`}
                          >
                            {formatInrCompact(group.financialRow.profitInr)} profit
                          </span>
                        </div>
                      )}
                    <span className="mt-0.5 shrink-0 text-ink-subtle">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-line bg-canvas px-4 py-3.5 sm:px-5">
                    {group.events.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        No filing records fall within this financial year in the supplied dataset.
                      </p>
                    ) : (
                      <ul className="space-y-2.5">
                        {group.events.map((ev) => (
                          <li
                            key={`${ev.id}-${ev.rawIndex}`}
                            className="flex flex-col gap-1 rounded border border-line bg-surface px-3 py-2.5 text-xs sm:flex-row sm:items-start sm:justify-between"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-ink">{ev.form}</span>
                                <button
                                  type="button"
                                  onClick={() => onInspectFiling(ev.id)}
                                  className="font-mono text-[11px] text-ink-muted underline decoration-line-strong underline-offset-2 hover:text-accent"
                                >
                                  {ev.id}
                                </button>
                                {ev.financialYearIsNullLegitimate && (
                                  <span className="text-[10px] text-ink-subtle">
                                    Event filing (not FY-specific)
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-ink-muted">{eventSummary(ev)}</p>
                            </div>
                            <span className="shrink-0 text-[11px] text-ink-subtle tabular-nums">
                              Filed {formatDisplayDate(ev.filedDate)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="min-h-8 rounded border border-line-strong bg-surface px-3 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="min-h-8 rounded border border-line-strong bg-surface px-3 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
