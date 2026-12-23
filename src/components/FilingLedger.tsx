import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { formatDisplayDate, formatInrCompact } from '../lib/format.ts';
import type { NormalizedFiling, ProcessFilingsResult } from '../lib/types.ts';

interface FilingLedgerProps {
  result: ProcessFilingsResult;
}

const PAGE_SIZE = 15;

type SortField = 'date_asc' | 'date_desc' | 'id_asc';

interface LedgerRow {
  record: NormalizedFiling;
  statusLabel: 'Used in calculations' | 'Superseded' | 'Duplicate copy' | 'Conflicting copy';
  statusTone: 'accent' | 'neutral' | 'warning';
  detailText: string;
}

function summarizeRecord(r: NormalizedFiling): string {
  if (!r.isKnownForm) return 'Unrecognized form type';
  switch (r.form) {
    case 'Accounts':
      return `${formatInrCompact(r.revenueInr)} rev · ${formatInrCompact(r.profitInr)} profit (${r.unit})`;
    case 'Annual return':
      return `${r.shareholders ?? '—'} shareholders`;
    case 'Incorporation':
      return `${formatInrCompact(r.capitalInr)} capital · ${r.directors.join(', ')}`;
    case 'Share allotment':
      return `${r.shares?.toLocaleString('en-IN') ?? '—'} shares · ${formatInrCompact(r.raisedInr)}`;
    case 'Loan registered':
    case 'Loan repaid':
      return `${r.lender ?? '—'} · ${formatInrCompact(r.amountInr)}`;
    case 'Director joined':
    case 'Director left':
      return r.name ?? '—';
  }
}

export function FilingLedger({ result }: FilingLedgerProps) {
  const [query, setQuery] = useState('');
  const [formFilter, setFormFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortField>('date_asc');
  const [page, setPage] = useState(0);
  const [expandedRow, setExpandedRow] = useState<number | null>(null);

  const allRows: LedgerRow[] = useMemo(() => {
    const supersededSet = new Set(result.supersededAccounts.map((s) => s.superseded.rawIndex));
    const canonicalSet = new Set(result.canonicalRecords.map((r) => r.rawIndex));
    const conflictingRawSet = new Set<number>();
    for (const d of result.duplicates) {
      if (d.type === 'conflicting_duplicate') {
        for (const r of d.rawRecords) conflictingRawSet.add(r.rawIndex);
      }
    }

    return result.normalizedRecords.map((record) => {
      if (conflictingRawSet.has(record.rawIndex)) {
        return {
          record,
          statusLabel: 'Conflicting copy',
          statusTone: 'warning',
          detailText: summarizeRecord(record),
        };
      }
      if (!canonicalSet.has(record.rawIndex)) {
        return {
          record,
          statusLabel: 'Duplicate copy',
          statusTone: 'neutral',
          detailText: summarizeRecord(record),
        };
      }
      if (supersededSet.has(record.rawIndex)) {
        return {
          record,
          statusLabel: 'Superseded',
          statusTone: 'neutral',
          detailText: summarizeRecord(record),
        };
      }
      return {
        record,
        statusLabel: 'Used in calculations',
        statusTone: 'accent',
        detailText: summarizeRecord(record),
      };
    });
  }, [result]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = allRows.filter(({ record, statusLabel, detailText }) => {
      if (formFilter !== 'ALL' && record.form !== formFilter) return false;
      if (!q) return true;
      return (
        record.id.toLowerCase().includes(q) ||
        record.form.toLowerCase().includes(q) ||
        (record.financialYear?.toLowerCase().includes(q) ?? false) ||
        (record.filedDate?.toLowerCase().includes(q) ?? false) ||
        statusLabel.toLowerCase().includes(q) ||
        detailText.toLowerCase().includes(q)
      );
    });

    rows.sort((a, b) => {
      if (sortBy === 'id_asc') {
        const idCmp = a.record.id.localeCompare(b.record.id);
        return idCmp !== 0 ? idCmp : a.record.rawIndex - b.record.rawIndex;
      }
      const dA = a.record.filedDate ?? '';
      const dB = b.record.filedDate ?? '';
      const cmp = sortBy === 'date_asc' ? dA.localeCompare(dB) : dB.localeCompare(dA);
      return cmp !== 0 ? cmp : a.record.rawIndex - b.record.rawIndex;
    });

    return rows;
  }, [allRows, query, formFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const hasActiveFilters = query.trim().length > 0 || formFilter !== 'ALL';

  function resetFilters() {
    setQuery('');
    setFormFilter('ALL');
    setPage(0);
  }

  return (
    <section id="ledger" aria-labelledby="ledger-heading" className="scroll-mt-32">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="ledger-heading" className="text-lg font-semibold text-ink">
            Original filing ledger
          </h2>
          <p className="mt-0.5 text-xs text-ink-subtle">
            Includes duplicate and superseded records so every processing decision stays auditable.
          </p>
        </div>
        <span className="text-xs text-ink-subtle tabular-nums">
          Showing {filtered.length} of {allRows.length} records
        </span>
      </div>

      {/* Controls */}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search by ID, form, FY, or details…"
            aria-label="Search filing ledger"
            className="min-h-9 w-full rounded-md border border-line-strong bg-surface pl-9 pr-3 text-xs text-ink placeholder:text-ink-subtle"
          />
        </div>

        <select
          value={formFilter}
          onChange={(e) => {
            setFormFilter(e.target.value);
            setPage(0);
          }}
          aria-label="Filter by filing type"
          className="min-h-9 rounded-md border border-line-strong bg-surface px-2.5 text-xs text-ink"
        >
          <option value="ALL">All filing types</option>
          {result.stats.distinctFilingTypes.map((form) => (
            <option key={form} value={form}>
              {form}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortField)}
          aria-label="Sort filings"
          className="min-h-9 rounded-md border border-line-strong bg-surface px-2.5 text-xs text-ink"
        >
          <option value="date_asc">Date (oldest first)</option>
          <option value="date_desc">Date (newest first)</option>
          <option value="id_asc">Filing ID (A–Z)</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex min-h-9 items-center justify-center gap-1 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        {pageRows.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-ink-muted">
            <p>No filings match your current search or filter.</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 text-xs font-medium text-accent underline underline-offset-2"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle/70 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                    <th className="py-2.5 pl-4 pr-2">ID</th>
                    <th className="px-3 py-2.5">Form</th>
                    <th className="px-3 py-2.5">Filed date</th>
                    <th className="px-3 py-2.5">FY</th>
                    <th className="px-3 py-2.5">Details</th>
                    <th className="py-2.5 pl-3 pr-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map(({ record, statusLabel, statusTone, detailText }) => {
                    const isOpen = expandedRow === record.rawIndex;
                    return (
                      <Fragment key={record.rawIndex}>
                        <tr
                          className="border-b border-line/80 hover:bg-surface-subtle/40"
                        >
                          <td className="py-2.5 pl-4 pr-2">
                            <button
                              type="button"
                              onClick={() => setExpandedRow(isOpen ? null : record.rawIndex)}
                              aria-expanded={isOpen}
                              className="inline-flex items-center gap-1 font-mono font-medium text-ink hover:text-accent"
                            >
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{record.id}</span>
                            </button>
                          </td>
                          <td className="px-3 py-2.5 font-medium text-ink">{record.form}</td>
                          <td className="px-3 py-2.5 text-ink-muted">
                            {formatDisplayDate(record.filedDate)}
                          </td>
                          <td className="px-3 py-2.5 text-ink-muted">
                            {record.financialYear ?? 'Event'}
                          </td>
                          <td className="px-3 py-2.5 text-ink-muted">{detailText}</td>
                          <td className="py-2.5 pl-3 pr-4">
                            <span
                              className={`inline-block whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                                statusTone === 'accent'
                                  ? 'border-accent/25 bg-accent-soft text-accent'
                                  : statusTone === 'warning'
                                    ? 'border-warning/35 bg-warning-soft text-warning'
                                    : 'border-line bg-surface-subtle text-ink-muted'
                              }`}
                            >
                              {statusLabel}
                            </span>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr key={`${record.rawIndex}-raw`} className="border-b border-line bg-canvas">
                            <td colSpan={6} className="px-5 py-3">
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                                Raw source record (#{record.rawIndex})
                              </p>
                              <pre className="mt-1.5 overflow-x-auto font-mono text-[11px] leading-relaxed text-ink-muted">
                                {JSON.stringify(record.raw, null, 2)}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-line md:hidden">
              {pageRows.map(({ record, statusLabel, statusTone, detailText }) => {
                const isOpen = expandedRow === record.rawIndex;
                return (
                  <div key={record.rawIndex} className="p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono font-semibold text-ink">{record.id}</span>
                        <span className="mx-1.5 text-ink-subtle">·</span>
                        <span className="font-medium text-ink">{record.form}</span>
                      </div>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                          statusTone === 'accent'
                            ? 'border-accent/25 bg-accent-soft text-accent'
                            : statusTone === 'warning'
                              ? 'border-warning/35 bg-warning-soft text-warning'
                              : 'border-line bg-surface-subtle text-ink-muted'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-ink-muted">{detailText}</p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-ink-subtle tabular-nums">
                      <span>
                        Filed {formatDisplayDate(record.filedDate)} ·{' '}
                        {record.financialYear ? `FY ${record.financialYear}` : 'Event filing'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedRow(isOpen ? null : record.rawIndex)}
                        aria-expanded={isOpen}
                        className="font-medium text-accent"
                      >
                        {isOpen ? 'Hide raw' : 'View raw'}
                      </button>
                    </div>
                    {isOpen && (
                      <pre className="mt-2 overflow-x-auto rounded border border-line bg-canvas p-2.5 font-mono text-[10px] leading-relaxed text-ink-muted">
                        {JSON.stringify(record.raw, null, 2)}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between text-xs text-ink-subtle">
          <span className="tabular-nums">
            Page {safePage + 1} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="min-h-8 rounded border border-line-strong bg-surface px-3 font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="min-h-8 rounded border border-line-strong bg-surface px-3 font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
