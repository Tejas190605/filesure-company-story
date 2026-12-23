import { ArrowRight, AlertTriangle } from 'lucide-react';
import type { ProcessFilingsResult } from '../lib/types.ts';

interface StorySummaryProps {
  result: ProcessFilingsResult;
}

export function StorySummary({ result }: StorySummaryProps) {
  const unresolvedCount = result.findings.filter(
    (f) =>
      f.category === 'unresolved_financial_anomaly' ||
      f.category === 'unresolved_chronology_contradiction',
  ).length;
  const missingCount = result.coverage.accountYearsMissing.length;

  return (
    <section id="summary" aria-labelledby="summary-heading" className="scroll-mt-28">
      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              The company in 60 seconds
            </p>
            <h2 id="summary-heading" className="mt-1 text-lg font-semibold text-ink">
              Executive summary from supplied records
            </h2>
          </div>

          {(unresolvedCount > 0 || missingCount > 0) && (
            <a
              href="#data-quality"
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded border border-warning/30 bg-warning-soft px-2.5 py-1 text-xs font-medium text-warning transition-colors hover:bg-amber-100/70 sm:self-center"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                {unresolvedCount} item{unresolvedCount === 1 ? '' : 's'} to verify
                {missingCount > 0 ? ` · ${missingCount} missing FY` : ''}
              </span>
            </a>
          )}
        </div>

        <div className="mt-4 max-w-4xl space-y-2.5 text-[15px] leading-relaxed text-ink-muted">
          {result.narrative.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-xs font-medium">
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
            <span>Review data limitations &amp; evidence</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
