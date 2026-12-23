import { ArrowRight, AlertTriangle } from 'lucide-react';
import { formatDisplayDate, formatInrCompact, formatPercent } from '../lib/format.ts';
import type { ProcessFilingsResult } from '../lib/types.ts';

interface StorySummaryProps {
  result: ProcessFilingsResult;
  onInspectFiling: (id: string) => void;
}

function FilingChip({ id, onClick }: { id: string; onClick: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onClick(id)}
      className="inline-flex items-center rounded border border-line-strong bg-surface-subtle px-1.5 py-0 font-mono text-[11px] font-medium text-ink transition-colors hover:border-accent/50 hover:bg-accent-soft hover:text-accent"
      title={`Inspect source filing ${id}`}
    >
      {id}
    </button>
  );
}

export function StorySummary({ result, onInspectFiling }: StorySummaryProps) {
  const { company, metrics, coverage, directorHistory, shareAllotments, loanPairs, findings } =
    result;

  const incRecord = result.timeline.find((r) => r.form === 'Incorporation') ?? null;
  const unresolvedCount = findings.filter(
    (f) =>
      f.category === 'unresolved_financial_anomaly' ||
      f.category === 'unresolved_chronology_contradiction',
  ).length;
  const missingCount = coverage.accountYearsMissing.length;
  const loanConflict = loanPairs.find((p) => p.status === 'chronology_conflict') ?? null;
  const anomalyFinding =
    findings.find((f) => f.code === 'SHARP_REVENUE_DROP') ?? null;

  return (
    <section id="summary" aria-labelledby="summary-heading" className="scroll-mt-28">
      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              The company in 60 seconds
            </p>
            <h2 id="summary-heading" className="mt-0.5 text-lg font-semibold text-ink">
              Executive summary from supplied records
            </h2>
          </div>

          {(unresolvedCount > 0 || missingCount > 0) && (
            <a
              href="#data-quality"
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded border border-warning/35 bg-warning-soft px-2.5 py-1 text-xs font-medium text-warning transition-colors hover:bg-amber-100/70 sm:self-center"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                {unresolvedCount} item{unresolvedCount === 1 ? '' : 's'} to verify
                {missingCount > 0 ? ` · ${missingCount} missing FY` : ''}
              </span>
            </a>
          )}
        </div>

        {/* Crisp scannable editorial beats with 1-click source evidence */}
        <ul className="mt-3.5 grid grid-cols-1 gap-2.5 text-[13.5px] leading-relaxed text-ink-muted md:grid-cols-2 md:gap-x-6">
          <li className="border-l-2 border-line-strong pl-3">
            <span className="font-semibold text-ink">Origins: </span>
            {company.incorporatedDate ? (
              <>
                Incorporated on {formatDisplayDate(company.incorporatedDate)}
                {company.initialCapitalInr !== null
                  ? ` with ${formatInrCompact(company.initialCapitalInr)} initial capital`
                  : ''}
                {directorHistory.initialDirectors.length > 0
                  ? ` (${directorHistory.initialDirectors.join(', ')})`
                  : ''}
                . {incRecord && <FilingChip id={incRecord.id} onClick={onInspectFiling} />}
              </>
            ) : (
              'No incorporation record present in supplied dataset.'
            )}
          </li>

          <li className="border-l-2 border-accent pl-3">
            <span className="font-semibold text-ink">Latest reported: </span>
            {metrics.latestFinancialYear && metrics.latestRevenueInr !== null ? (
              <>
                In FY {metrics.latestFinancialYear}:{' '}
                <strong className="font-semibold text-ink tabular-nums">
                  {formatInrCompact(metrics.latestRevenueInr)}
                </strong>{' '}
                revenue,{' '}
                <strong
                  className={`font-semibold tabular-nums ${
                    metrics.latestProfitInr !== null && metrics.latestProfitInr < 0
                      ? 'text-negative'
                      : 'text-ink'
                  }`}
                >
                  {formatInrCompact(metrics.latestProfitInr)}
                </strong>{' '}
                profit ({formatPercent(metrics.latestProfitMarginPct, 2)} margin).{' '}
                {metrics.latestFilingId && (
                  <FilingChip id={metrics.latestFilingId} onClick={onInspectFiling} />
                )}
              </>
            ) : (
              'No valid financial accounts supplied.'
            )}
          </li>

          <li className="border-l-2 border-line-strong pl-3">
            <span className="font-semibold text-ink">Capital &amp; board: </span>
            {shareAllotments.records.length > 0 ? (
              <>
                {formatInrCompact(shareAllotments.totalRaisedInr)} equity allotment (
                {shareAllotments.totalSharesAllotted.toLocaleString('en-IN')} shares){' '}
                {shareAllotments.records[0] && (
                  <FilingChip id={shareAllotments.records[0].id} onClick={onInspectFiling} />
                )}
                .{' '}
              </>
            ) : null}
            {directorHistory.currentDirectors.length > 0 ? (
              <>
                Board per supplied filings: {directorHistory.currentDirectors.join(', ')}.
              </>
            ) : (
              'No director records supplied.'
            )}
          </li>

          <li
            className={`border-l-2 pl-3 ${
              unresolvedCount > 0 || missingCount > 0 ? 'border-warning' : 'border-line-strong'
            }`}
          >
            <span className="font-semibold text-ink">Key limitations: </span>
            {unresolvedCount === 0 && missingCount === 0 ? (
              'No unresolved anomalies or missing financial years detected.'
            ) : (
              <>
                {missingCount > 0 && `FY ${coverage.accountYearsMissing.join(', FY ')} absent. `}
                {anomalyFinding?.affectedFilingIds[0] && (
                  <>
                    Sharp revenue swing flagged{' '}
                    <FilingChip
                      id={anomalyFinding.affectedFilingIds[0]}
                      onClick={onInspectFiling}
                    />
                    .{' '}
                  </>
                )}
                {loanConflict && (
                  <>
                    Loan dates conflict{' '}
                    {loanConflict.registration && (
                      <FilingChip id={loanConflict.registration.id} onClick={onInspectFiling} />
                    )}{' '}
                    {loanConflict.repayment && (
                      <FilingChip id={loanConflict.repayment.id} onClick={onInspectFiling} />
                    )}
                    .
                  </>
                )}
              </>
            )}
          </li>
        </ul>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-xs font-medium">
          <a
            href="#financials"
            className="inline-flex items-center gap-1 text-accent transition-colors hover:text-accent-hover"
          >
            <span>Inspect financial charts &amp; table</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <a
            href="#timeline"
            className="inline-flex items-center gap-1 text-ink-muted transition-colors hover:text-ink"
          >
            <span>Read year-by-year journey</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <a
            href="#data-quality"
            className="inline-flex items-center gap-1 text-ink-muted transition-colors hover:text-ink"
          >
            <span>Review behind the numbers</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
