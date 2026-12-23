import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, FileDiff } from 'lucide-react';
import { formatInrCompact, formatInrExact, formatPercent } from '../lib/format.ts';
import type { FinancialYearRow } from '../lib/types.ts';

type ChartView = 'revenue' | 'profit' | 'margin';

interface FinancialChartProps {
  series: FinancialYearRow[];
  onInspectFiling?: (id: string) => void;
}

interface ChartDatum {
  fy: string;
  shortFy: string;
  revenueCr: number | null;
  profitL: number | null;
  marginPct: number | null;
  revenueInr: number | null;
  profitInr: number | null;
  status: FinancialYearRow['status'];
  hasAnomaly: boolean;
  isRevised: boolean;
  isPartialYear: boolean;
  filingId: string | null;
  declaredUnit: string | null;
  rawRevenue: number | null;
  rawProfit: number | null;
}

const MAX_CHART_YEARS = 24;

function CustomTooltip({
  active,
  payload,
  view,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartDatum }>;
  view: ChartView;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const d = payload[0]?.payload;
  if (!d) return null;

  return (
    <div className="max-w-xs rounded-md border border-line-strong bg-surface p-3 text-xs shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold text-ink tabular-nums">FY {d.fy}</span>
        {d.filingId && <span className="font-mono text-[11px] text-ink-subtle">{d.filingId}</span>}
      </div>

      {d.status === 'missing' ? (
        <p className="mt-1.5 text-ink-muted">No financial accounts supplied for this year.</p>
      ) : d.status === 'ambiguous' ? (
        <p className="mt-1.5 text-warning">Multiple ambiguous accounts filings.</p>
      ) : (
        <div className="mt-1.5 space-y-1 tabular-nums">
          {view === 'revenue' && (
            <p className="text-ink">
              Revenue: <strong className="font-semibold">{formatInrCompact(d.revenueInr)}</strong>{' '}
              <span className="text-ink-subtle">({formatInrExact(d.revenueInr)})</span>
            </p>
          )}
          {view === 'profit' && (
            <p className={d.profitInr !== null && d.profitInr < 0 ? 'text-negative' : 'text-ink'}>
              Profit: <strong className="font-semibold">{formatInrCompact(d.profitInr)}</strong>{' '}
              <span className="text-ink-subtle">({formatInrExact(d.profitInr)})</span>
            </p>
          )}
          {view === 'margin' && (
            <p className={d.marginPct !== null && d.marginPct < 0 ? 'text-negative' : 'text-ink'}>
              Margin: <strong className="font-semibold">{formatPercent(d.marginPct, 2)}</strong>
            </p>
          )}

          {d.declaredUnit && d.rawRevenue !== null && d.rawProfit !== null && (
            <p className="text-[11px] text-ink-subtle">
              Declared: {d.rawRevenue} rev / {d.rawProfit} profit ({d.declaredUnit})
            </p>
          )}

          {d.isRevised && (
            <p className="pt-1 text-[11px] font-medium text-accent">
              Revised accounts used (original preserved below)
            </p>
          )}
          {d.hasAnomaly && (
            <p className="pt-1 text-[11px] font-medium text-warning">
              Flagged anomaly — declared value retained unchanged
            </p>
          )}
          {d.isPartialYear && (
            <p className="pt-1 text-[11px] text-ink-subtle">Partial first operating year</p>
          )}
        </div>
      )}
    </div>
  );
}

export function FinancialChart({ series, onInspectFiling }: FinancialChartProps) {
  const [view, setView] = useState<ChartView>('revenue');
  const [showAllRecent, setShowAllRecent] = useState(false);

  const visibleSeries = useMemo(() => {
    if (series.length <= MAX_CHART_YEARS || showAllRecent) {
      return series.slice(-MAX_CHART_YEARS);
    }
    return series.slice(-12);
  }, [series, showAllRecent]);

  const data: ChartDatum[] = useMemo(
    () =>
      visibleSeries.map((r) => ({
        fy: r.financialYear,
        shortFy: r.financialYear.replace(/^20/, ''),
        revenueCr: r.revenueInr !== null ? r.revenueInr / 10_000_000 : null,
        profitL: r.profitInr !== null ? r.profitInr / 100_000 : null,
        marginPct: r.profitMarginPct !== null ? Number(r.profitMarginPct.toFixed(2)) : null,
        revenueInr: r.revenueInr,
        profitInr: r.profitInr,
        status: r.status,
        hasAnomaly: r.hasAnomalyWarning,
        isRevised: Boolean(r.canonicalAccount?.isExplicitRevision),
        isPartialYear: r.isPartialYear,
        filingId: r.canonicalAccount?.id ?? null,
        declaredUnit: r.canonicalAccount?.unit ?? null,
        rawRevenue: r.canonicalAccount?.rawRevenue ?? null,
        rawProfit: r.canonicalAccount?.rawProfit ?? null,
      })),
    [visibleSeries],
  );

  const missingYears = visibleSeries.filter((r) => r.status === 'missing').map((r) => r.financialYear);
  const anomalyYears = visibleSeries
    .filter((r) => r.hasAnomalyWarning && r.anomalyCodes.includes('SHARP_REVENUE_DROP'))
    .map((r) => r.financialYear);
  const revisedYears = visibleSeries.filter((r) => r.canonicalAccount?.isExplicitRevision);

  const tabs: Array<{ key: ChartView; label: string; unit: string }> = [
    { key: 'revenue', label: 'Revenue', unit: '₹ Crores' },
    { key: 'profit', label: 'Profit', unit: '₹ Lakhs' },
    { key: 'margin', label: 'Profit margin', unit: '%' },
  ];

  const activeTab = tabs.find((t) => t.key === view)!;

  return (
    <div className="rounded-lg border border-line bg-surface p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-ink">
            {activeTab.label} by financial year
          </h3>
          <p className="mt-0.5 text-xs text-ink-subtle">
            Units: {activeTab.unit} · Indian FY (April–March)
            {onInspectFiling ? ' · Click any bar or point to inspect its source filing' : ''}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chart metric view"
          className="inline-flex w-full rounded-md border border-line bg-surface-subtle p-0.5 sm:w-auto"
        >
          {tabs.map((tab) => {
            const active = view === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(tab.key)}
                className={`min-h-8 flex-1 rounded px-3 py-1 text-xs font-medium transition-colors sm:flex-none ${
                  active
                    ? 'bg-surface text-ink shadow-xs ring-1 ring-line'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {series.length > MAX_CHART_YEARS && (
        <div className="mt-3 flex items-center justify-between rounded border border-line bg-surface-subtle px-3 py-1.5 text-xs text-ink-muted">
          <span>
            Showing most recent {visibleSeries.length} of {series.length} financial years for
            readability. All years remain searchable in the table below.
          </span>
          <button
            type="button"
            onClick={() => setShowAllRecent((prev) => !prev)}
            className="ml-2 shrink-0 font-medium text-accent hover:text-accent-hover"
          >
            {showAllRecent ? 'Show 12' : `Show ${Math.min(MAX_CHART_YEARS, series.length)}`}
          </button>
        </div>
      )}

      <div
        className="mt-5 h-72 w-full sm:h-80"
        role="img"
        aria-label={`${activeTab.label} chart across financial years showing declared values, missing gaps, and flagged anomalies. Exact values are provided in the accessible table below.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          {view === 'revenue' ? (
            <BarChart data={data} margin={{ top: 12, right: 12, left: -4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="shortFy"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `₹${v}`}
              />
              <Tooltip content={<CustomTooltip view="revenue" />} cursor={{ fill: '#f1f5f9' }} />
              <ReferenceLine y={0} stroke="#94a3b8" />
              <Bar
                dataKey="revenueCr"
                radius={[3, 3, 0, 0]}
                maxBarSize={44}
                cursor={onInspectFiling ? 'pointer' : undefined}
                onClick={(entry) => {
                  const id = (entry as { payload?: ChartDatum })?.payload?.filingId;
                  if (id && onInspectFiling) onInspectFiling(id);
                }}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.fy}
                    fill={
                      entry.hasAnomaly && entry.revenueCr !== null && entry.revenueCr < 0.5
                        ? '#b45309'
                        : entry.isRevised
                          ? '#0d9488'
                          : '#0f766e'
                    }
                    fillOpacity={entry.hasAnomaly ? 0.85 : 1}
                  />
                ))}
              </Bar>
            </BarChart>
          ) : view === 'profit' ? (
            <BarChart data={data} margin={{ top: 12, right: 12, left: -4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="shortFy"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `₹${v}L`}
              />
              <Tooltip content={<CustomTooltip view="profit" />} cursor={{ fill: '#f1f5f9' }} />
              <ReferenceLine y={0} stroke="#475569" strokeWidth={1.25} />
              <Bar
                dataKey="profitL"
                maxBarSize={44}
                cursor={onInspectFiling ? 'pointer' : undefined}
                onClick={(entry) => {
                  const id = (entry as { payload?: ChartDatum })?.payload?.filingId;
                  if (id && onInspectFiling) onInspectFiling(id);
                }}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.fy}
                    fill={
                      entry.profitL !== null && entry.profitL < 0
                        ? '#b91c1c'
                        : entry.hasAnomaly
                          ? '#b45309'
                          : '#047857'
                    }
                    radius={entry.profitL !== null && entry.profitL < 0 ? 0 : 2}
                  />
                ))}
              </Bar>
            </BarChart>
          ) : (
            <LineChart data={data} margin={{ top: 12, right: 12, left: -4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="shortFy"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}%`}
              />
              <Tooltip content={<CustomTooltip view="margin" />} />
              <ReferenceLine y={0} stroke="#475569" strokeWidth={1.25} />
              <Line
                type="monotone"
                dataKey="marginPct"
                stroke="#0f766e"
                strokeWidth={2}
                connectNulls={false}
                dot={(props) => {
                  const { cx, cy, payload } = props as {
                    cx?: number;
                    cy?: number;
                    payload?: ChartDatum;
                  };
                  if (cx === undefined || cy === undefined || !payload || payload.marginPct === null) {
                    return <g />;
                  }
                  const isNeg = payload.marginPct < 0;
                  const fill = isNeg ? '#b91c1c' : payload.hasAnomaly ? '#b45309' : '#0f766e';
                  return (
                    <circle
                      key={payload.fy}
                      cx={cx}
                      cy={cy}
                      r={payload.hasAnomaly ? 5.5 : 4}
                      fill={payload.hasAnomaly ? '#ffffff' : fill}
                      stroke={fill}
                      strokeWidth={2}
                      style={{ cursor: onInspectFiling && payload.filingId ? 'pointer' : 'default' }}
                      onClick={() => {
                        if (payload.filingId && onInspectFiling) onInspectFiling(payload.filingId);
                      }}
                    />
                  );
                }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Legend & transparent annotations */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-3 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-accent" aria-hidden="true" />
          <span>Reported value</span>
        </span>
        {view !== 'revenue' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-negative" aria-hidden="true" />
            <span>Loss / negative margin</span>
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-warning" aria-hidden="true" />
          <span>Flagged anomaly (declared value kept)</span>
        </span>
        {missingYears.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-xs border border-dashed border-line-strong bg-surface-subtle"
              aria-hidden="true"
            />
            <span>Gap = no accounts supplied ({missingYears.map((y) => `FY ${y}`).join(', ')})</span>
          </span>
        )}
      </div>

      {(anomalyYears.length > 0 || revisedYears.length > 0 || missingYears.length > 0) && (
        <div className="mt-3 space-y-2 text-xs">
          {anomalyYears.length > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-ink-muted">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
              <p>
                <strong className="font-semibold text-ink">
                  FY {anomalyYears.join(', FY ')} shown exactly as declared:
                </strong>{' '}
                The sharp revenue change is flagged as an unresolved anomaly. Values are not altered
                automatically.{' '}
                <a href="#data-quality" className="font-medium text-accent underline underline-offset-2">
                  View evidence in Behind the numbers
                </a>
                .
              </p>
            </div>
          )}

          {revisedYears.length > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-accent/25 bg-accent-soft px-3 py-2 text-ink-muted">
              <FileDiff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <p>
                <strong className="font-semibold text-ink">
                  Revised accounts used for {revisedYears.map((r) => `FY ${r.financialYear}`).join(', ')}:
                </strong>{' '}
                Original superseded filings remain inspectable in the table below and in the Filing
                Ledger.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
