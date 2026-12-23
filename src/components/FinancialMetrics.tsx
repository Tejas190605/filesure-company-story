import { formatDisplayDate, formatInrCompact, formatInrExact, formatPercent } from '../lib/format.ts';
import type { ProcessFilingsResult } from '../lib/types.ts';

interface FinancialMetricsProps {
  result: ProcessFilingsResult;
  onInspectFiling: (id: string) => void;
}

export function FinancialMetrics({ result, onInspectFiling }: FinancialMetricsProps) {
  const { metrics, shareAllotments } = result;
  const isLatestNegative = metrics.latestProfitInr !== null && metrics.latestProfitInr < 0;

  return (
    <section aria-label="Key financial metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <p className="text-xs font-medium text-ink-subtle">Latest reported revenue</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">
          {formatInrCompact(metrics.latestRevenueInr)}
        </p>
        <p className="mt-1 text-xs text-ink-muted tabular-nums">
          {formatInrExact(metrics.latestRevenueInr)}
        </p>
        <p className="mt-3 border-t border-line pt-2 text-[11px] text-ink-subtle tabular-nums">
          {metrics.latestFinancialYear ? `FY ${metrics.latestFinancialYear}` : 'No accounts'}
          {metrics.latestFilingId ? (
            <>
              {' '}
              ·{' '}
              <button
                type="button"
                onClick={() => onInspectFiling(metrics.latestFilingId!)}
                className="font-mono text-ink-muted underline decoration-line-strong underline-offset-2 hover:text-accent"
              >
                {metrics.latestFilingId}
              </button>
            </>
          ) : null}
          {metrics.latestFilingDate ? ` · ${formatDisplayDate(metrics.latestFilingDate)}` : ''}
        </p>
      </div>

      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <p className="text-xs font-medium text-ink-subtle">Latest reported profit</p>
        <p
          className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
            isLatestNegative ? 'text-negative' : 'text-ink'
          }`}
        >
          {formatInrCompact(metrics.latestProfitInr)}
        </p>
        <p className="mt-1 text-xs text-ink-muted tabular-nums">
          {formatInrExact(metrics.latestProfitInr)}
        </p>
        <p className="mt-3 border-t border-line pt-2 text-[11px] text-ink-subtle tabular-nums">
          {metrics.latestFinancialYear ? `FY ${metrics.latestFinancialYear}` : 'No accounts'}
          {metrics.latestFilingId ? (
            <>
              {' '}
              ·{' '}
              <button
                type="button"
                onClick={() => onInspectFiling(metrics.latestFilingId!)}
                className="font-mono text-ink-muted underline decoration-line-strong underline-offset-2 hover:text-accent"
              >
                {metrics.latestFilingId}
              </button>
            </>
          ) : null}
        </p>
      </div>

      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <p className="text-xs font-medium text-ink-subtle">Calculated profit margin</p>
        <p
          className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
            isLatestNegative ? 'text-negative' : 'text-ink'
          }`}
        >
          {formatPercent(metrics.latestProfitMarginPct, 2)}
        </p>
        <p className="mt-1 text-xs text-ink-muted">Profit ÷ revenue (same FY)</p>
        <p className="mt-3 border-t border-line pt-2 text-[11px] text-ink-subtle tabular-nums">
          {metrics.latestFinancialYear ? `FY ${metrics.latestFinancialYear}` : 'Unavailable'}
        </p>
      </div>

      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <p className="text-xs font-medium text-ink-subtle">Share allotment proceeds</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">
          {shareAllotments.records.length > 0
            ? formatInrCompact(shareAllotments.totalRaisedInr, shareAllotments.totalRaisedInr % 100_000 === 0 ? 0 : 2)
            : '—'}
        </p>
        <p className="mt-1 text-xs text-ink-muted tabular-nums">
          {shareAllotments.records.length > 0
            ? `${formatInrExact(shareAllotments.totalRaisedInr)} (${shareAllotments.totalSharesAllotted.toLocaleString('en-IN')} shares)`
            : 'No allotments in dataset'}
        </p>
        <p className="mt-3 border-t border-line pt-2 text-[11px] text-ink-subtle">
          {shareAllotments.records.length > 0 ? (
            <>
              Proceeds, not paid-up capital ·{' '}
              {shareAllotments.records.map((r, idx) => (
                <span key={r.id}>
                  {idx > 0 ? ', ' : ''}
                  <button
                    type="button"
                    onClick={() => onInspectFiling(r.id)}
                    className="font-mono text-ink-muted underline decoration-line-strong underline-offset-2 hover:text-accent"
                  >
                    {r.id}
                  </button>
                </span>
              ))}
            </>
          ) : (
            'Proceeds distinct from paid-up capital'
          )}
        </p>
      </div>
    </section>
  );
}
