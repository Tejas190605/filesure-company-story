import { AlertTriangle } from 'lucide-react';
import { formatDisplayDate, formatInrCompact, formatInrExact } from '../lib/format.ts';
import type { ProcessFilingsResult } from '../lib/types.ts';

interface FundingSectionProps {
  result: ProcessFilingsResult;
  onInspectFiling: (id: string) => void;
}

export function FundingSection({ result, onInspectFiling }: FundingSectionProps) {
  const { shareAllotments, company, loanPairs } = result;

  return (
    <section
      aria-label="Funding and loan records"
      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      {/* Equity & Capital */}
      <div className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">Capital &amp; equity funding</h2>
        <p className="mt-1 text-xs text-ink-subtle">
          Initial incorporation capital and share allotment proceeds are reported separately because
          face value versus securities premium is not specified in the source.
        </p>

        <dl className="mt-4 space-y-3 text-sm tabular-nums">
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2.5">
            <dt className="text-ink-muted">Initial reported capital</dt>
            <dd className="text-right font-semibold text-ink">
              {formatInrCompact(company.initialCapitalInr)}
              <span className="block text-[11px] font-normal text-ink-subtle">
                {formatInrExact(company.initialCapitalInr)}
              </span>
            </dd>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-ink-muted">Reported allotment proceeds</dt>
            <dd className="text-right font-semibold text-ink">
              {shareAllotments.records.length > 0
                ? formatInrCompact(shareAllotments.totalRaisedInr)
                : '—'}
              <span className="block text-[11px] font-normal text-ink-subtle">
                {shareAllotments.records.length > 0
                  ? formatInrExact(shareAllotments.totalRaisedInr)
                  : 'No allotments in dataset'}
              </span>
            </dd>
          </div>
        </dl>

        {shareAllotments.records.length > 0 && (
          <ul className="mt-4 space-y-2">
            {shareAllotments.records.map((rec) => (
              <li
                key={rec.id}
                className="rounded border border-line bg-canvas px-3 py-2.5 text-xs tabular-nums"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectFiling(rec.id)}
                    className="font-mono font-medium text-ink underline decoration-line-strong underline-offset-2 hover:text-accent"
                  >
                    {rec.id}
                  </button>
                  <span className="text-ink-subtle">
                    Filed {formatDisplayDate(rec.filedDate)}
                  </span>
                </div>
                <p className="mt-1 text-ink-muted">
                  {rec.shares?.toLocaleString('en-IN') ?? '—'} shares allotted ·{' '}
                  {formatInrExact(rec.raisedInr)} raised
                  {rec.impliedPricePerShareInr !== null
                    ? ` (implied ₹${rec.impliedPricePerShareInr.toLocaleString('en-IN')}/share)`
                    : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Loans */}
      <div className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">Loan records</h2>
        <p className="mt-1 text-xs text-ink-subtle">
          Registration and repayment records are never summed together as total borrowing.
        </p>

        {loanPairs.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">No loan records in this dataset.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {loanPairs.map((pair, idx) => {
              const isConflict = pair.status === 'chronology_conflict';
              return (
                <div
                  key={`${pair.lender}-${pair.amountInr}-${idx}`}
                  className={`rounded-md border p-4 text-xs ${
                    isConflict
                      ? 'border-warning/40 bg-warning-soft/60'
                      : 'border-line bg-canvas'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">{pair.lender}</p>
                      <p className="mt-0.5 text-ink-muted tabular-nums">
                        {formatInrCompact(pair.amountInr)} ({formatInrExact(pair.amountInr)})
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium ${
                        isConflict
                          ? 'border-warning/40 bg-surface text-warning'
                          : 'border-line-strong bg-surface text-ink-muted'
                      }`}
                    >
                      {isConflict && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                      {isConflict
                        ? 'Status unresolved'
                        : pair.status === 'matched_chronological_order'
                          ? 'Chronological match'
                          : pair.status === 'unmatched_registration'
                            ? 'Registration only'
                            : 'Repayment only'}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded border border-line bg-surface px-2.5 py-2">
                      <dt className="text-[11px] text-ink-subtle">Loan registered</dt>
                      <dd className="mt-0.5 font-medium text-ink tabular-nums">
                        {pair.registration ? (
                          <>
                            {formatDisplayDate(pair.registration.filedDate)}{' '}
                            <button
                              type="button"
                              onClick={() => onInspectFiling(pair.registration!.id)}
                              className="font-mono text-[11px] font-normal text-ink-muted underline decoration-line-strong underline-offset-2 hover:text-accent"
                            >
                              ({pair.registration.id})
                            </button>
                          </>
                        ) : (
                          'Not in dataset'
                        )}
                      </dd>
                    </div>
                    <div className="rounded border border-line bg-surface px-2.5 py-2">
                      <dt className="text-[11px] text-ink-subtle">Loan repaid</dt>
                      <dd className="mt-0.5 font-medium text-ink tabular-nums">
                        {pair.repayment ? (
                          <>
                            {formatDisplayDate(pair.repayment.filedDate)}{' '}
                            <button
                              type="button"
                              onClick={() => onInspectFiling(pair.repayment!.id)}
                              className="font-mono text-[11px] font-normal text-ink-muted underline decoration-line-strong underline-offset-2 hover:text-accent"
                            >
                              ({pair.repayment.id})
                            </button>
                          </>
                        ) : (
                          'Not in dataset'
                        )}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-3 leading-relaxed text-ink-muted">{pair.explanation}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
