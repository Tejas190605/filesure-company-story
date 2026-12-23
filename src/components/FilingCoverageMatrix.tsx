import type { FinancialYearRow } from '../lib/types.ts';

interface FilingCoverageMatrixProps {
  series: FinancialYearRow[];
  onInspectFiling: (id: string) => void;
}

export function FilingCoverageMatrix({ series, onInspectFiling }: FilingCoverageMatrixProps) {
  if (series.length === 0) return null;

  return (
    <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-ink">Filing coverage by financial year</h3>
          <p className="mt-0.5 text-xs text-ink-subtle">
            Click any supplied cell to inspect its source record. &ldquo;Absent&rdquo; means not
            present in this dataset — it does not prove non-compliance.
          </p>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[540px] border-collapse text-left text-[11px] tabular-nums">
          <thead>
            <tr className="border-b border-line text-ink-subtle">
              <th className="py-2 pr-3 font-semibold uppercase tracking-wide">Filing type</th>
              {series.map((row) => (
                <th
                  key={row.financialYear}
                  className="px-1.5 py-2 text-center font-medium text-ink-muted"
                >
                  {row.financialYear.replace(/^20/, '')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            <tr>
              <th scope="row" className="py-2.5 pr-3 font-medium text-ink">
                Accounts
              </th>
              {series.map((row) => {
                const acct = row.canonicalAccount;
                if (!acct) {
                  return (
                    <td key={row.financialYear} className="px-1 py-2 text-center">
                      <span className="inline-block w-full rounded border border-dashed border-line-strong bg-surface-subtle px-1.5 py-1 text-[10px] text-ink-subtle">
                        Absent
                      </span>
                    </td>
                  );
                }

                const isRevised = acct.isExplicitRevision;
                const isFlagged = row.hasAnomalyWarning;
                const label = isFlagged ? 'Flagged' : isRevised ? 'Revised' : 'Present';
                const cls = isFlagged
                  ? 'border-warning/40 bg-warning-soft text-warning hover:border-warning'
                  : isRevised
                    ? 'border-accent/40 bg-accent-soft text-accent hover:border-accent'
                    : 'border-accent/20 bg-accent-soft/60 text-ink hover:border-accent/50';

                return (
                  <td key={row.financialYear} className="px-1 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => onInspectFiling(acct.id)}
                      title={`Inspect FY ${row.financialYear} accounts (${acct.id})`}
                      className={`inline-block w-full rounded border px-1.5 py-1 text-[10px] font-medium transition-colors ${cls}`}
                    >
                      {label}
                    </button>
                  </td>
                );
              })}
            </tr>

            <tr>
              <th scope="row" className="py-2.5 pr-3 font-medium text-ink">
                Annual return
              </th>
              {series.map((row) => {
                const ar = row.annualReturn;
                if (!ar) {
                  return (
                    <td key={row.financialYear} className="px-1 py-2 text-center">
                      <span className="inline-block w-full rounded border border-dashed border-line bg-canvas px-1.5 py-1 text-[10px] text-ink-subtle">
                        Absent
                      </span>
                    </td>
                  );
                }

                return (
                  <td key={row.financialYear} className="px-1 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => onInspectFiling(ar.id)}
                      title={`Inspect FY ${row.financialYear} annual return (${ar.id})`}
                      className="inline-block w-full rounded border border-accent/20 bg-accent-soft/60 px-1.5 py-1 text-[10px] font-medium text-ink transition-colors hover:border-accent/50"
                    >
                      Present
                    </button>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
