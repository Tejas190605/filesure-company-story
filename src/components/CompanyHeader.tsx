import { FileJson, Printer, RotateCcw } from 'lucide-react';
import { formatDisplayDate } from '../lib/format.ts';
import type { ProcessFilingsResult } from '../lib/types.ts';

interface CompanyHeaderProps {
  result: ProcessFilingsResult;
  isCustomDataset: boolean;
  customFileName: string | null;
  onOpenUpload: () => void;
  onResetDemo: () => void;
}

const NAV_ITEMS = [
  { href: '#summary', label: 'Summary' },
  { href: '#financials', label: 'Financials' },
  { href: '#timeline', label: 'Timeline' },
  { href: '#governance', label: 'People & Capital' },
  { href: '#data-quality', label: 'Behind the numbers' },
  { href: '#ledger', label: 'Filings' },
] as const;

export function CompanyHeader({
  result,
  isCustomDataset,
  customFileName,
  onOpenUpload,
  onResetDemo,
}: CompanyHeaderProps) {
  const { company, coverage, stats } = result;
  const firstFy = coverage.expectedYears[0] ?? null;
  const lastFy = coverage.expectedYears[coverage.expectedYears.length - 1] ?? null;
  const periodLabel =
    firstFy && lastFy ? (firstFy === lastFy ? `FY ${firstFy}` : `FY ${firstFy} – FY ${lastFy}`) : 'No reporting years';

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-13 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent text-xs font-semibold text-white">
                FS
              </span>
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="truncate text-sm font-semibold tracking-tight text-ink">
                  Company Story
                </span>
                <span className="hidden text-xs text-ink-subtle sm:inline">
                  Filing intelligence demo
                </span>
              </div>
            </div>

            <div className="no-print flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="hidden min-h-9 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle sm:inline-flex"
                title="Print or save PDF report"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Print / PDF</span>
              </button>
              {isCustomDataset && (
                <button
                  type="button"
                  onClick={onResetDemo}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Reset demo</span>
                  <span className="sm:hidden">Reset</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-accent/30 bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:border-accent/50 hover:bg-teal-50"
              >
                <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Load JSON</span>
              </button>
            </div>
          </div>

          <nav
            aria-label="Section navigation"
            className="no-print -mx-4 flex items-center gap-1 overflow-x-auto border-t border-line/70 px-4 py-1 sm:mx-0 sm:px-0"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="shrink-0 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {/* Non-sticky identity band so scrolling gives full reading height on phones & laptops */}
      <div className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded border border-warning/30 bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning">
                  {isCustomDataset
                    ? `Custom dataset${customFileName ? `: ${customFileName}` : ''}`
                    : 'Fictional demonstration data'}
                </span>
                {company.incorporatedDate && (
                  <span className="text-xs text-ink-subtle tabular-nums">
                    Incorporated {formatDisplayDate(company.incorporatedDate)}
                  </span>
                )}
              </div>
              <h1 className="mt-1.5 break-words text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
                {company.name ?? 'Unnamed company'}
              </h1>
            </div>

            <dl className="flex shrink-0 flex-wrap gap-x-6 gap-y-2 border-t border-line pt-3 text-xs md:border-t-0 md:pt-0">
              <div>
                <dt className="text-ink-subtle">Reporting period</dt>
                <dd className="mt-0.5 font-medium text-ink tabular-nums">{periodLabel}</dd>
              </div>
              <div>
                <dt className="text-ink-subtle">Records processed</dt>
                <dd className="mt-0.5 font-medium text-ink tabular-nums">
                  {stats.rawRecordCount.toLocaleString('en-IN')} raw ·{' '}
                  {stats.canonicalRecordCount.toLocaleString('en-IN')} unique
                </dd>
              </div>
              <div>
                <dt className="text-ink-subtle">Financial accounts</dt>
                <dd className="mt-0.5 font-medium text-ink tabular-nums">
                  {stats.canonicalFinancialYearsCount} selected · {stats.supersededAccountsCount}{' '}
                  superseded
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </>
  );
}
