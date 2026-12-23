import { FileText, RotateCcw } from 'lucide-react';

interface EmptyStateProps {
  companyName: string | null;
  onResetDemo: () => void;
  onOpenUpload: () => void;
}

export function EmptyState({ companyName, onResetDemo, onOpenUpload }: EmptyStateProps) {
  return (
    <section className="rounded-lg border border-line bg-surface px-6 py-12 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-surface-subtle text-ink-subtle">
        <FileText className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-3 text-base font-semibold text-ink">
        No filing records supplied{companyName ? ` for ${companyName}` : ''}
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-muted">
        The JSON file parsed cleanly, but its <code className="font-mono text-xs">filings</code>{' '}
        array is empty. Load another JSON file or return to the sample dataset.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-medium text-white hover:bg-accent-hover"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset to sample data</span>
        </button>
        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex min-h-9 items-center rounded-md border border-line-strong bg-surface px-4 text-xs font-medium text-ink hover:bg-surface-subtle"
        >
          Load another JSON
        </button>
      </div>
    </section>
  );
}
