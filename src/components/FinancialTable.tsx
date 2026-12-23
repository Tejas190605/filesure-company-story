import { Fragment, useState } from 'react';
import { ChevronDown, ChevronRight, Download } from 'lucide-react';
import { buildFinancialSeriesCsv, downloadCsvFile } from '../lib/exportCsv.ts';
import { formatDisplayDate, formatInrCompact, formatInrExact, formatPercent } from '../lib/format.ts';
import type { FinancialYearRow, SupersededAccount } from '../lib/types.ts';

interface FinancialTableProps {
  companyName: string | null;
  series: FinancialYearRow[];
  supersededAccounts: SupersededAccount[];
  onInspectFiling: (id: string) => void;
}

export function FinancialTable({
  companyName,
  series,
  supersededAccounts,
  onInspectFiling,
}: FinancialTableProps) {
  const [expandedFy, setExpandedFy] = useState<string | null>(null);

  function handleExportCsv() {
    const csv = buildFinancialSeriesCsv(companyName, series);
    const slug = (companyName ?? 'company')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'company';
    downloadCsvFile(`${slug}-financials-inr.csv`, csv);
  }

  return (
    <div className="rounded-lg border border-line bg-surface">
      <div className="flex flex-col gap-2 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h3 className="text-base font-semibold text-ink">All financial years (exact INR)</h3>
          <p className="mt-0.5 text-xs text-ink-subtle">
            Click any source ID to open original evidence, or expand revised/flagged rows for diffs.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="no-print inline-flex min-h-8 shrink-0 items-center gap-1.5 self-start rounded-md border border-line-strong bg-surface px-3 py-1 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle sm:self-center"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Desktop & tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-xs tabular-nums">
          <thead>
            <tr className="border-b border-line bg-surface-subtle/70 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
              <th className="py-2.5 pl-6 pr-3">FY</th>
              <th className="px-3 py-2.5">Source ID</th>
              <th className="px-3 py-2.5">Filed date</th>
              <th className="px-3 py-2.5 text-right">Revenue (INR)</th>
              <th className="px-3 py-2.5 text-right">Profit (INR)</th>
              <th className="px-3 py-2.5 text-right">Margin</th>
              <th className="px-3 py-2.5 text-right">YoY rev</th>
              <th className="py-2.5 pl-3 pr-6">Notes</th>
            </tr>
          </thead>
          <tbody>
            {series.map((row) => {
              const hasDetails =
                row.supersededAccounts.length > 0 ||
                row.hasAnomalyWarning ||
                row.isPartialYear ||
                row.yoyQualification !== null;
              const isExpanded = expandedFy === row.financialYear;
              const supersededInfo = supersededAccounts.find(
                (s) => s.financialYear === row.financialYear,
              );

              return (
                <Fragment key={row.financialYear}>
                  <tr
                    className={`border-b border-line/80 transition-colors ${
                      row.status === 'missing'
                        ? 'bg-surface-subtle/40 text-ink-subtle'
                        : 'hover:bg-surface-subtle/40'
                    }`}
                  >
                    <td className="py-3 pl-6 pr-3 font-medium text-ink">
                      <div className="flex items-center gap-1.5">
                        {hasDetails ? (
                          <button
                            type="button"
                            onClick={() => setExpandedFy(isExpanded ? null : row.financialYear)}
                            aria-expanded={isExpanded}
                            aria-label={`Toggle details for FY ${row.financialYear}`}
                            className="inline-flex h-5 w-5 items-center justify-center rounded text-ink-muted hover:bg-line/60 hover:text-ink"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        ) : (
                          <span className="inline-block w-5" aria-hidden="true" />
                        )}
                        <span>{row.financialYear}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-ink-muted">
                      {row.canonicalAccount ? (
                        <button
                          type="button"
                          onClick={() => onInspectFiling(row.canonicalAccount!.id)}
                          className="underline decoration-line-strong underline-offset-2 hover:text-accent"
                        >
                          {row.canonicalAccount.id}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-3 text-ink-muted">
                      {formatDisplayDate(row.canonicalAccount?.filedDate ?? null)}
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-ink">
                      {row.status === 'missing' ? 'No accounts' : formatInrExact(row.revenueInr)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-medium ${
                        row.profitInr !== null && row.profitInr < 0
                          ? 'text-negative'
                          : 'text-ink'
                      }`}
                    >
                      {row.status === 'missing' ? '—' : formatInrExact(row.profitInr)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right ${
                        row.profitMarginPct !== null && row.profitMarginPct < 0
                          ? 'text-negative'
                          : 'text-ink-muted'
                      }`}
                    >
                      {formatPercent(row.profitMarginPct, 2)}
                    </td>
                    <td className="px-3 py-3 text-right text-ink-muted">
                      {!row.yoyComparable
                        ? '—'
                        : row.hasAnomalyWarning
                          ? 'Qualified'
                          : row.isPartialYear
                            ? '—'
                            : formatPercent(row.yoyRevenuePct, 1, true)}
                    </td>
                    <td className="py-3 pl-3 pr-6">
                      <div className="flex flex-wrap gap-1">
                        {row.status === 'missing' && (
                          <span className="rounded border border-line-strong bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                            Missing in dataset
                          </span>
                        )}
                        {row.status === 'ambiguous' && (
                          <span className="rounded border border-warning/30 bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning">
                            Ambiguous
                          </span>
                        )}
                        {row.canonicalAccount?.isExplicitRevision && (
                          <span className="rounded border border-accent/30 bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent">
                            Revised
                          </span>
                        )}
                        {row.hasAnomalyWarning && (
                          <span className="rounded border border-warning/30 bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning">
                            Flagged anomaly
                          </span>
                        )}
                        {row.isPartialYear && (
                          <span className="rounded border border-line bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                            Partial year
                          </span>
                        )}
                        {row.canonicalAccount && (
                          <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] text-ink-subtle">
                            {row.canonicalAccount.unit}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr key={`${row.financialYear}-detail`} className="border-b border-line bg-canvas">
                      <td colSpan={8} className="px-6 py-3 text-xs text-ink-muted">
                        <div className="space-y-2">
                          {row.canonicalAccount && (
                            <p>
                              <strong className="font-semibold text-ink">Declared source:</strong>{' '}
                              <span className="font-mono">{row.canonicalAccount.id}</span> reported{' '}
                              {row.canonicalAccount.rawRevenue} revenue and{' '}
                              {row.canonicalAccount.rawProfit} profit in{' '}
                              <strong>{row.canonicalAccount.unit}</strong>.
                            </p>
                          )}
                          {supersededInfo && (
                            <p>
                              <strong className="font-semibold text-ink">Revision comparison:</strong>{' '}
                              Superseded <span className="font-mono">{supersededInfo.superseded.id}</span>{' '}
                              (filed {formatDisplayDate(supersededInfo.superseded.filedDate)},{' '}
                              {formatInrExact(supersededInfo.superseded.revenueInr)} revenue,{' '}
                              {formatInrExact(supersededInfo.superseded.profitInr)} profit). Delta:{' '}
                              <span className="font-medium text-ink">
                                {supersededInfo.diff.revenueDeltaInr >= 0 ? '+' : ''}
                                {formatInrExact(supersededInfo.diff.revenueDeltaInr)} revenue
                              </span>
                              ,{' '}
                              <span className="font-medium text-ink">
                                {supersededInfo.diff.profitDeltaInr >= 0 ? '+' : ''}
                                {formatInrExact(supersededInfo.diff.profitDeltaInr)} profit
                              </span>
                              .
                            </p>
                          )}
                          {row.yoyQualification && <p>{row.yoyQualification}</p>}
                          {row.isPartialYear && (
                            <p>
                              Partial first operating year covering {row.partialYearDays} days up to
                              31 March.
                            </p>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile card list (no horizontal page overflow, full parity for revision/detail inspection) */}
      <div className="divide-y divide-line md:hidden">
        {series.map((row) => {
          const hasDetails =
            row.supersededAccounts.length > 0 ||
            row.hasAnomalyWarning ||
            row.isPartialYear ||
            row.yoyQualification !== null;
          const isExpanded = expandedFy === row.financialYear;
          const supersededInfo = supersededAccounts.find(
            (s) => s.financialYear === row.financialYear,
          );

          return (
            <div key={row.financialYear} className="p-4 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">FY {row.financialYear}</span>
                <span className="font-mono text-[11px] text-ink-subtle">
                  {row.canonicalAccount?.id ?? 'No filing'}
                </span>
              </div>

              {row.status === 'missing' ? (
                <p className="mt-1.5 text-ink-muted">No financial accounts in supplied dataset.</p>
              ) : (
                <dl className="mt-2.5 grid grid-cols-3 gap-2">
                  <div>
                    <dt className="text-[11px] text-ink-subtle">Revenue</dt>
                    <dd className="mt-0.5 font-medium text-ink">{formatInrCompact(row.revenueInr)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-ink-subtle">Profit</dt>
                    <dd
                      className={`mt-0.5 font-medium ${
                        row.profitInr !== null && row.profitInr < 0 ? 'text-negative' : 'text-ink'
                      }`}
                    >
                      {formatInrCompact(row.profitInr)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-ink-subtle">Margin</dt>
                    <dd
                      className={`mt-0.5 font-medium ${
                        row.profitMarginPct !== null && row.profitMarginPct < 0
                          ? 'text-negative'
                          : 'text-ink'
                      }`}
                    >
                      {formatPercent(row.profitMarginPct, 2)}
                    </dd>
                  </div>
                </dl>
              )}

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {row.canonicalAccount?.isExplicitRevision && (
                    <span className="rounded border border-accent/30 bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent">
                      Revised
                    </span>
                  )}
                  {row.hasAnomalyWarning && (
                    <span className="rounded border border-warning/30 bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning">
                      Flagged anomaly
                    </span>
                  )}
                  {row.isPartialYear && (
                    <span className="rounded border border-line bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                      Partial year
                    </span>
                  )}
                  {row.canonicalAccount && (
                    <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] text-ink-subtle">
                      Filed {formatDisplayDate(row.canonicalAccount.filedDate)} · {row.canonicalAccount.unit}
                    </span>
                  )}
                </div>
                {hasDetails && (
                  <button
                    type="button"
                    onClick={() => setExpandedFy(isExpanded ? null : row.financialYear)}
                    aria-expanded={isExpanded}
                    className="shrink-0 font-medium text-accent"
                  >
                    {isExpanded ? 'Hide details' : 'Details'}
                  </button>
                )}
              </div>

              {isExpanded && (
                <div className="mt-2.5 space-y-1.5 rounded border border-line bg-canvas p-2.5 text-ink-muted">
                  {row.canonicalAccount && (
                    <p>
                      <strong className="font-semibold text-ink">Declared:</strong>{' '}
                      {row.canonicalAccount.rawRevenue} rev / {row.canonicalAccount.rawProfit} profit ({row.canonicalAccount.unit}). Exact: {formatInrExact(row.revenueInr)} / {formatInrExact(row.profitInr)}.
                    </p>
                  )}
                  {supersededInfo && (
                    <p>
                      <strong className="font-semibold text-ink">Revision diff:</strong>{' '}
                      Superseded <span className="font-mono">{supersededInfo.superseded.id}</span> ({formatInrExact(supersededInfo.superseded.revenueInr)} rev / {formatInrExact(supersededInfo.superseded.profitInr)} profit).
                    </p>
                  )}
                  {row.yoyQualification && <p>{row.yoyQualification}</p>}
                  {row.isPartialYear && (
                    <p>Partial first operating year ({row.partialYearDays} days up to 31 March).</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
