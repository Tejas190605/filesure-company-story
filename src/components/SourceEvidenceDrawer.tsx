import { useEffect, useRef } from 'react';
import { X, FileDiff, Copy, AlertTriangle } from 'lucide-react';
import { formatDisplayDate, formatInrCompact, formatInrExact, formatPercent } from '../lib/format.ts';
import type { ProcessFilingsResult } from '../lib/types.ts';

interface SourceEvidenceDrawerProps {
  filingId: string | null;
  result: ProcessFilingsResult;
  onClose: () => void;
  onSelectFiling: (id: string) => void;
}

export function SourceEvidenceDrawer({
  filingId,
  result,
  onClose,
  onSelectFiling,
}: SourceEvidenceDrawerProps) {
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!filingId) return;
    prevFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      prevFocusRef.current?.focus();
    };
  }, [filingId, onClose]);

  if (!filingId) return null;

  const matchingNormalized = result.normalizedRecords.filter((r) => r.id === filingId);
  const primary =
    result.canonicalRecords.find((r) => r.id === filingId) ?? matchingNormalized[0] ?? null;

  const duplicateGroup = result.duplicates.find((d) => d.id === filingId) ?? null;
  const supersededBy =
    result.supersededAccounts.find((s) => s.superseded.id === filingId) ?? null;
  const supersedes =
    result.supersededAccounts.filter((s) => s.replacedBy.id === filingId);
  const relatedFindings = result.findings.filter((f) =>
    f.affectedFilingIds.includes(filingId),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={drawerRef}
        className="flex h-full w-full max-w-lg flex-col border-l border-line bg-surface shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              Source filing evidence
            </p>
            <h2
              id="evidence-drawer-title"
              className="mt-0.5 flex flex-wrap items-center gap-2 text-lg font-semibold text-ink"
            >
              <span className="font-mono">{filingId}</span>
              {primary && (
                <span className="text-sm font-normal text-ink-muted">· {primary.form}</span>
              )}
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close source evidence panel"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div
          tabIndex={0}
          aria-label="Source filing evidence details"
          className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs"
        >
          {!primary ? (
            <p className="text-sm text-ink-muted">
              No normalized record found for filing ID <span className="font-mono">{filingId}</span>.
            </p>
          ) : (
            <>
              {/* Metadata summary */}
              <dl className="grid grid-cols-2 gap-3 rounded-md border border-line bg-canvas p-3.5 tabular-nums">
                <div>
                  <dt className="text-[11px] text-ink-subtle">Filing date (normalized)</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {formatDisplayDate(primary.filedDate)}
                  </dd>
                  {primary.rawFiled && primary.rawFiled !== primary.filedDate && (
                    <dd className="mt-0.5 text-[10px] text-ink-subtle">
                      Raw string: <span className="font-mono">{primary.rawFiled}</span>
                    </dd>
                  )}
                </div>
                <div>
                  <dt className="text-[11px] text-ink-subtle">Financial year</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {primary.financialYear
                      ? `FY ${primary.financialYear}`
                      : 'Event filing (null FY)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-subtle">Form type</dt>
                  <dd className="mt-0.5 font-medium text-ink">{primary.form}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-ink-subtle">Raw array position</dt>
                  <dd className="mt-0.5 font-mono text-ink">#{primary.rawIndex}</dd>
                </div>
              </dl>

              {/* Original vs Normalized figures for Accounts */}
              {primary.form === 'Accounts' && primary.isKnownForm && (
                <div className="rounded-md border border-line bg-surface p-3.5 tabular-nums">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                    Reported vs normalized figures
                  </h3>
                  <dl className="mt-2.5 grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-[11px] text-ink-subtle">Original declared</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {primary.rawRevenue} revenue
                      </dd>
                      <dd className="text-ink-muted">{primary.rawProfit} profit</dd>
                      <dd className="mt-0.5 text-[10px] text-ink-subtle">
                        Unit: <strong>{primary.unit}</strong>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-ink-subtle">Normalized INR</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {formatInrExact(primary.revenueInr)} ({formatInrCompact(primary.revenueInr)})
                      </dd>
                      <dd
                        className={
                          primary.profitInr < 0 ? 'text-negative' : 'text-ink-muted'
                        }
                      >
                        {formatInrExact(primary.profitInr)} ({formatInrCompact(primary.profitInr)})
                      </dd>
                      <dd className="mt-0.5 text-[10px] text-ink-subtle">
                        Margin: <strong>{formatPercent(primary.profitMarginPct, 2)}</strong>
                      </dd>
                    </div>
                  </dl>
                </div>
              )}

              {/* Duplicate relationship */}
              {duplicateGroup && (
                <div className="flex items-start gap-2.5 rounded-md border border-accent/25 bg-accent-soft p-3.5">
                  <Copy className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-semibold text-ink">
                      {duplicateGroup.type === 'exact_semantic_duplicate'
                        ? `Consolidated from ${duplicateGroup.rawRecords.length} identical copies`
                        : `Conflicting records share ID ${duplicateGroup.id}`}
                    </p>
                    <p className="text-ink-muted">
                      Raw dates observed:{' '}
                      <span className="font-mono">
                        {duplicateGroup.rawDates.map((d) => d ?? 'missing').join(', ')}
                      </span>
                      .
                    </p>
                  </div>
                </div>
              )}

              {/* Revision relationships */}
              {supersededBy && (
                <div className="flex items-start gap-2.5 rounded-md border border-line-strong bg-surface-subtle p-3.5">
                  <FileDiff className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-semibold text-ink">Superseded historical accounts</p>
                    <p className="text-ink-muted">
                      Replaced in canonical FY {supersededBy.financialYear} calculations by{' '}
                      <button
                        type="button"
                        onClick={() => onSelectFiling(supersededBy.replacedBy.id)}
                        className="font-mono font-medium text-accent underline underline-offset-2"
                      >
                        {supersededBy.replacedBy.id}
                      </button>{' '}
                      ({supersededBy.diff.revenueDeltaInr >= 0 ? '+' : ''}
                      {formatInrExact(supersededBy.diff.revenueDeltaInr)} revenue,{' '}
                      {supersededBy.diff.profitDeltaInr >= 0 ? '+' : ''}
                      {formatInrExact(supersededBy.diff.profitDeltaInr)} profit).
                    </p>
                  </div>
                </div>
              )}

              {supersedes.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-md border border-accent/25 bg-accent-soft p-3.5">
                  <FileDiff className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-semibold text-ink">Explicit revised accounts</p>
                    <p className="text-ink-muted">
                      Supersedes{' '}
                      {supersedes.map((s, idx) => (
                        <span key={s.superseded.id}>
                          {idx > 0 ? ', ' : ''}
                          <button
                            type="button"
                            onClick={() => onSelectFiling(s.superseded.id)}
                            className="font-mono font-medium text-accent underline underline-offset-2"
                          >
                            {s.superseded.id}
                          </button>
                        </span>
                      ))}{' '}
                      for FY {supersedes[0]?.financialYear}.
                    </p>
                  </div>
                </div>
              )}

              {/* Related findings */}
              {relatedFindings.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                    Related audit notes ({relatedFindings.length})
                  </h3>
                  <ul className="space-y-2">
                    {relatedFindings.map((f, idx) => {
                      const isUnresolved =
                        f.category === 'unresolved_financial_anomaly' ||
                        f.category === 'unresolved_chronology_contradiction';
                      return (
                        <li
                          key={`${f.code}-${idx}`}
                          className={`rounded-md border p-3 ${
                            isUnresolved
                              ? 'border-warning/40 bg-warning-soft/60'
                              : 'border-line bg-canvas'
                          }`}
                        >
                          <div className="flex items-start gap-1.5">
                            {isUnresolved && (
                              <AlertTriangle
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
                                aria-hidden="true"
                              />
                            )}
                            <div>
                              <p className="font-semibold text-ink">{f.title}</p>
                              <p className="mt-0.5 leading-relaxed text-ink-muted">
                                {f.explanation}
                              </p>
                              {f.code === 'SHARP_REVENUE_DROP' &&
                                typeof f.evidence.illustrativeIfCroresRevenueInr === 'number' &&
                                typeof f.evidence.illustrativeIfCroresProfitInr === 'number' && (
                                  <div className="mt-2 rounded border border-dashed border-warning/50 bg-surface p-2.5 text-[11px] text-ink-muted">
                                    <p className="font-semibold text-ink">
                                      Unverified hypothesis (never used in totals or charts)
                                    </p>
                                    <p className="mt-0.5 tabular-nums">
                                      If declared unit had been <strong>crores</strong> instead of{' '}
                                      <strong>{String(f.evidence.declaredUnit ?? 'lakhs')}</strong>,
                                      revenue would equal{' '}
                                      {formatInrExact(f.evidence.illustrativeIfCroresRevenueInr)} (
                                      {formatInrCompact(f.evidence.illustrativeIfCroresRevenueInr)})
                                      and profit would equal{' '}
                                      {formatInrExact(f.evidence.illustrativeIfCroresProfitInr)} (
                                      {formatInrCompact(f.evidence.illustrativeIfCroresProfitInr)}).
                                      Requires independent verification against the signed filing
                                      PDF/XBRL.
                                    </p>
                                  </div>
                                )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Raw JSON */}
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                  Original JSON record{matchingNormalized.length > 1 ? 's' : ''}
                </h3>
                <div className="mt-1.5 space-y-2">
                  {matchingNormalized.map((rec) => (
                    <pre
                      key={rec.rawIndex}
                      className="overflow-x-auto rounded-md border border-line bg-canvas p-3 font-mono text-[11px] leading-relaxed text-ink-muted"
                    >
                      {JSON.stringify(rec.raw, null, 2)}
                    </pre>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-line bg-canvas px-5 py-3 text-right">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-8 items-center rounded-md border border-line-strong bg-surface px-3.5 text-xs font-medium text-ink hover:bg-surface-subtle"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}
