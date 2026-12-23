import { formatDisplayDate } from '../lib/format.ts';
import type { ProcessFilingsResult } from '../lib/types.ts';

interface GovernanceSectionProps {
  result: ProcessFilingsResult;
}

export function GovernanceSection({ result }: GovernanceSectionProps) {
  const { directorHistory, financialSeries, coverage } = result;
  const arRows = financialSeries.filter((r) => r.annualReturn !== null);

  // Build recorded dates per director strictly from supplied events
  const joinDates = new Map<string, string | null>();
  const leaveDates = new Map<string, string | null>();

  for (const ev of directorHistory.events) {
    if (ev.event === 'initial' || ev.event === 'joined') {
      for (const name of ev.names) {
        if (!joinDates.has(name)) joinDates.set(name, ev.date);
      }
    } else if (ev.event === 'left') {
      for (const name of ev.names) {
        leaveDates.set(name, ev.date);
      }
    }
  }

  const departedDirectors = [...leaveDates.keys()].filter(
    (name) => !directorHistory.currentDirectors.includes(name),
  );

  return (
    <section
      id="governance"
      aria-labelledby="governance-heading"
      className="scroll-mt-32 grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      {/* Directors card */}
      <div className="rounded-lg border border-line bg-surface p-5">
        <h2 id="governance-heading" className="text-base font-semibold text-ink">
          Directors (per supplied records)
        </h2>
        <p className="mt-1 text-xs text-ink-subtle">
          Derived solely from supplied filing records — not independently verified against an
          external registry. Roles, DINs, and shareholdings are not included in this file.
        </p>

        {directorHistory.currentDirectors.length === 0 && departedDirectors.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">No director records in this dataset.</p>
        ) : (
          <div className="mt-4 space-y-4">
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                Listed per latest supplied filings
              </h3>
              <ul className="mt-2 divide-y divide-line rounded border border-line">
                {directorHistory.currentDirectors.map((name) => (
                  <li key={name} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm">
                    <span className="font-medium text-ink">{name}</span>
                    <span className="shrink-0 text-xs text-ink-subtle tabular-nums">
                      Recorded {formatDisplayDate(joinDates.get(name) ?? null)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {departedDirectors.length > 0 && (
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                  Recorded departures
                </h3>
                <ul className="mt-2 divide-y divide-line rounded border border-line bg-canvas">
                  {departedDirectors.map((name) => (
                    <li
                      key={name}
                      className="flex flex-col gap-0.5 px-3 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="text-ink-muted">{name}</span>
                      <span className="text-xs text-ink-subtle tabular-nums">
                        {formatDisplayDate(joinDates.get(name) ?? null)} → Left{' '}
                        {formatDisplayDate(leaveDates.get(name) ?? null)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Shareholders / Annual returns card */}
      <div className="rounded-lg border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">Shareholders (annual returns)</h2>
        <p className="mt-1 text-xs text-ink-subtle">
          Supplied dataset contains {arRows.length} annual return{arRows.length === 1 ? '' : 's'}
          {coverage.expectedYears.length > 0 ? ` across ${coverage.expectedYears.length} financial years` : ''}.
          Missing annual returns do not prove non-compliance and counts are not inferred.
        </p>

        {arRows.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">No annual returns supplied in this dataset.</p>
        ) : (
          <div className="mt-4 overflow-hidden rounded border border-line">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-line bg-surface-subtle/70 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
                  <th className="px-3 py-2">FY</th>
                  <th className="px-3 py-2">Source ID</th>
                  <th className="px-3 py-2">Filed date</th>
                  <th className="px-3 py-2 text-right">Shareholders</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {arRows.map((row) => (
                  <tr key={row.financialYear}>
                    <td className="px-3 py-2.5 font-medium text-ink">{row.financialYear}</td>
                    <td className="px-3 py-2.5 font-mono text-ink-muted">
                      {row.annualReturn?.id ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 text-ink-muted">
                      {formatDisplayDate(row.annualReturn?.filedDate ?? null)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-ink">
                      {row.shareholders ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
