import { Suspense, lazy, useMemo, useState } from 'react';
import rawDemoData from '../data/filings.json';
import { CompanyHeader } from './components/CompanyHeader.tsx';
import { CompanyTimeline } from './components/CompanyTimeline.tsx';
import { DataQualityPanel } from './components/DataQualityPanel.tsx';
import { DatasetUpload } from './components/DatasetUpload.tsx';
import { EmptyState } from './components/EmptyState.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { FilingCoverageMatrix } from './components/FilingCoverageMatrix.tsx';
import { FilingLedger } from './components/FilingLedger.tsx';
import { FinancialMetrics } from './components/FinancialMetrics.tsx';
import { FinancialTable } from './components/FinancialTable.tsx';
import { FundingSection } from './components/FundingSection.tsx';
import { GovernanceSection } from './components/GovernanceSection.tsx';
import { SourceEvidenceDrawer } from './components/SourceEvidenceDrawer.tsx';
import { StorySummary } from './components/StorySummary.tsx';
import { processFilings } from './lib/processFilings.ts';
import type { ProcessFilingsResult } from './lib/types.ts';

const FinancialChart = lazy(() =>
  import('./components/FinancialChart.tsx').then((m) => ({ default: m.FinancialChart })),
);

function ChartSkeleton() {
  return (
    <div
      className="h-[540px] w-full animate-pulse rounded-lg border border-line bg-surface p-4 sm:h-[480px] sm:p-6"
      aria-busy="true"
      aria-label="Loading financial chart"
    >
      <div className="h-5 w-48 rounded bg-surface-subtle" />
      <div className="mt-2 h-3 w-72 max-w-full rounded bg-surface-subtle" />
      <div className="mt-6 h-72 w-full rounded bg-surface-subtle sm:h-80" />
    </div>
  );
}

function CompanyStoryApp() {
  const defaultResult = useMemo(() => processFilings(rawDemoData), []);
  const [result, setResult] = useState<ProcessFilingsResult>(defaultResult);
  const [isCustomDataset, setIsCustomDataset] = useState(false);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedFilingId, setSelectedFilingId] = useState<string | null>(null);

  function handleLoadCustom(nextResult: ProcessFilingsResult, fileName: string | null) {
    setResult(nextResult);
    setIsCustomDataset(true);
    setCustomFileName(fileName);
  }

  function handleResetDemo() {
    setResult(defaultResult);
    setIsCustomDataset(false);
    setCustomFileName(null);
  }

  const isEmptyDataset = result.stats.rawRecordCount === 0;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <CompanyHeader
        result={result}
        isCustomDataset={isCustomDataset}
        customFileName={customFileName}
        onOpenUpload={() => setIsUploadOpen(true)}
        onResetDemo={handleResetDemo}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        {isEmptyDataset ? (
          <EmptyState
            companyName={result.company.name}
            onResetDemo={handleResetDemo}
            onOpenUpload={() => setIsUploadOpen(true)}
          />
        ) : (
          <>
            <StorySummary result={result} onInspectFiling={setSelectedFilingId} />

            <FinancialMetrics result={result} onInspectFiling={setSelectedFilingId} />

            {result.financialSeries.length > 0 && (
              <section
                id="financials"
                aria-labelledby="financials-heading"
                className="scroll-mt-32 space-y-4"
              >
                <div>
                  <h2 id="financials-heading" className="text-lg font-semibold text-ink">
                    Financial performance
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-subtle">
                    Switch between revenue, profit, and margin views. Every value traces to its
                    source filing ID and declared unit.
                  </p>
                </div>
                <Suspense fallback={<ChartSkeleton />}>
                  <FinancialChart
                    series={result.financialSeries}
                    onInspectFiling={setSelectedFilingId}
                  />
                </Suspense>
                <FilingCoverageMatrix
                  series={result.financialSeries}
                  onInspectFiling={setSelectedFilingId}
                />
                <FinancialTable
                  companyName={result.company.name}
                  series={result.financialSeries}
                  supersededAccounts={result.supersededAccounts}
                  onInspectFiling={setSelectedFilingId}
                />
              </section>
            )}

            <CompanyTimeline result={result} onInspectFiling={setSelectedFilingId} />

            <GovernanceSection result={result} />

            <FundingSection result={result} onInspectFiling={setSelectedFilingId} />

            <DataQualityPanel result={result} onInspectFiling={setSelectedFilingId} />

            <FilingLedger result={result} />
          </>
        )}
      </main>

      <footer className="mt-12 border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-ink-subtle sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            Take-home assignment prototype built for the FileSure AI Builder Internship. Not an
            official FileSure product.
          </p>
          <p>
            Source dataset:{' '}
            {isCustomDataset
              ? `Custom local JSON (${customFileName ?? 'browser memory'})`
              : 'Fictional sample (data/filings.json)'}
          </p>
        </div>
      </footer>

      <DatasetUpload
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onLoadSuccess={handleLoadCustom}
      />

      <SourceEvidenceDrawer
        filingId={selectedFilingId}
        result={result}
        onClose={() => setSelectedFilingId(null)}
        onSelectFiling={setSelectedFilingId}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CompanyStoryApp />
    </ErrorBoundary>
  );
}
