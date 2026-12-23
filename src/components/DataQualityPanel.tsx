import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  USER_FACING_BUCKETS,
  bucketForFinding,
  findingWhyItMatters,
} from '../lib/findingLabels.ts';
import type { DataQualityFinding, ProcessFilingsResult } from '../lib/types.ts';

interface DataQualityPanelProps {
  result: ProcessFilingsResult;
  onInspectFiling: (id: string) => void;
}

function severityBadge(finding: DataQualityFinding): { label: string; cls: string } {
  if (finding.category === 'unresolved_chronology_contradiction' || finding.category === 'unresolved_financial_anomaly') {
    return {
      label: finding.severity === 'critical' ? 'Needs review' : 'Check context',
      cls: 'border-warning/40 bg-warning-soft text-warning',
    };
  }
  if (finding.category === 'data_coverage_gap') {
    return { label: 'Not in file', cls: 'border-line-strong bg-surface-subtle text-ink-muted' };
  }
  if (finding.resolutionStatus === 'resolved') {
    return { label: 'Handled', cls: 'border-accent/25 bg-accent-soft text-accent' };
  }
  return { label: 'Note', cls: 'border-line bg-surface-subtle text-ink-muted' };
}

export function DataQualityPanel({ result, onInspectFiling }: DataQualityPanelProps) {
  const [expandedCode, setExpandedCode] = useState<string | null>(null);

  const grouped = USER_FACING_BUCKETS.map((bucket) => ({
    ...bucket,
    items: result.findings.filter((f) => bucketForFinding(f) === bucket.key),
  })).filter((g) => g.items.length > 0);

  return (
    <section id="data-quality" aria-labelledby="dq-heading" className="scroll-mt-32">
      <div className="mb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          Data quality &amp; transparency
        </p>
        <h2 id="dq-heading" className="mt-1 text-lg font-semibold text-ink">
          Behind the numbers
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-muted">
          Raw filing exports often mix units, date formats, duplicate copies, and revisions. We
          clean deterministic formatting differences automatically, and leave contradictory or
          suspicious figures unchanged for your review.
        </p>
      </div>

      {/* Clear distinction summary strip */}
      <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-md border border-line bg-surface px-3.5 py-2.5 text-xs">
          <dt className="text-ink-subtle">Raw records</dt>
          <dd className="mt-0.5 text-lg font-semibold text-ink tabular-nums">
            {result.stats.rawRecordCount.toLocaleString('en-IN')}
          </dd>
        </div>
        <div className="rounded-md border border-line bg-surface px-3.5 py-2.5 text-xs">
          <dt className="text-ink-subtle">Deduplicated records</dt>
          <dd className="mt-0.5 text-lg font-semibold text-ink tabular-nums">
            {result.stats.canonicalRecordCount.toLocaleString('en-IN')}
          </dd>
        </div>
        <div className="rounded-md border border-line bg-surface px-3.5 py-2.5 text-xs">
          <dt className="text-ink-subtle">Selected accounts</dt>
          <dd className="mt-0.5 text-lg font-semibold text-ink tabular-nums">
            {result.stats.canonicalFinancialYearsCount}
          </dd>
        </div>
        <div className="rounded-md border border-line bg-surface px-3.5 py-2.5 text-xs">
          <dt className="text-ink-subtle">Superseded accounts</dt>
          <dd className="mt-0.5 text-lg font-semibold text-ink tabular-nums">
            {result.stats.supersededAccountsCount}
          </dd>
        </div>
      </dl>

      <div className="space-y-6">
        {grouped.map((group) => (
          <div key={group.key}>
            <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">
                {group.label}{' '}
                <span className="font-normal text-ink-subtle tabular-nums">
                  ({group.items.length})
                </span>
              </h3>
              <p className="text-xs text-ink-subtle">{group.description}</p>
            </div>

            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {group.items.map((finding, idx) => {
                const key = `${finding.code}-${finding.affectedFilingIds.join('-')}-${idx}`;
                const isOpen = expandedCode === key;
                const badge = severityBadge(finding);

                return (
                  <div key={key}>
                    <button
                      type="button"
                      onClick={() => setExpandedCode(isOpen ? null : key)}
                      aria-expanded={isOpen}
                      className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-subtle/50 sm:px-5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-sm font-medium text-ink">{finding.title}</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          {finding.explanation}
                        </p>
                      </div>
                      <span className="mt-1 shrink-0 text-ink-subtle">
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="border-t border-line bg-canvas px-4 py-4 text-xs sm:px-5">
                        <dl className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div>
                            <dt className="font-semibold text-ink">Why it matters</dt>
                            <dd className="mt-0.5 leading-relaxed text-ink-muted">
                              {findingWhyItMatters(finding)}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-ink">What we did</dt>
                            <dd className="mt-0.5 leading-relaxed text-ink-muted">
                              {finding.handlingDecision}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-ink">Remaining uncertainty</dt>
                            <dd className="mt-0.5 leading-relaxed text-ink-muted">
                              {finding.remainingUncertainty}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-ink">Affected source filing IDs</dt>
                            <dd className="mt-1 flex flex-wrap gap-1.5">
                              {finding.affectedFilingIds.length === 0 ? (
                                <span className="text-ink-subtle">Dataset-level observation</span>
                              ) : (
                                finding.affectedFilingIds.map((id) => (
                                  <button
                                    key={id}
                                    type="button"
                                    onClick={() => onInspectFiling(id)}
                                    className="rounded border border-line-strong bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink transition-colors hover:border-accent/50 hover:bg-accent-soft hover:text-accent"
                                    title={`Inspect source filing ${id}`}
                                  >
                                    {id}
                                  </button>
                                ))
                              )}
                            </dd>
                          </div>
                        </dl>

                        {Object.keys(finding.evidence).length > 0 && (
                          <div className="mt-3 rounded border border-line bg-surface p-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                              Original source evidence
                            </p>
                            <pre className="mt-1.5 overflow-x-auto font-mono text-[11px] leading-relaxed text-ink-muted">
                              {JSON.stringify(finding.evidence, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
