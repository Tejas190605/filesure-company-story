import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, Upload, X } from 'lucide-react';
import { processFilings } from '../lib/processFilings.ts';
import type { ProcessFilingsResult } from '../lib/types.ts';

interface DatasetUploadProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadSuccess: (result: ProcessFilingsResult, fileName: string | null) => void;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB client-side guard

export function DatasetUpload({ isOpen, onClose, onLoadSuccess }: DatasetUploadProps) {
  const [pastedText, setPastedText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function handleValidateAndLoad(rawText: string, fileName: string | null) {
    setError(null);
    if (rawText.trim().length === 0) {
      setError('The supplied file or text is empty. Your previous dataset remains active.');
      return;
    }

    const parsed = processFilings(rawText);
    if (!parsed.ok) {
      const rawMsg = (parsed.parseError ?? 'Invalid filings JSON.').trim();
      const withPeriod = rawMsg.endsWith('.') ? rawMsg : `${rawMsg}.`;
      setError(`${withPeriod} Your previous dataset remains active.`);
      return;
    }

    onLoadSuccess(parsed, fileName);
    setPastedText('');
    onClose();
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError(
        `File exceeds the 5 MB browser limit (${(file.size / (1024 * 1024)).toFixed(1)} MB). Your previous dataset remains active.`,
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      handleValidateAndLoad(content, file.name);
    };
    reader.onerror = () => {
      setError('Could not read the selected file. Please try again.');
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    handleValidateAndLoad(pastedText, 'Pasted JSON');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-dialog-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-line bg-surface p-5 shadow-lg sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="upload-dialog-title" className="text-base font-semibold text-ink">
              Load custom filings JSON
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Processed locally in your browser — nothing is uploaded to any server.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close upload dialog"
            className="rounded p-1 text-ink-subtle hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-line-strong bg-canvas px-4 py-5 text-center transition-colors hover:border-accent/50 hover:bg-accent-soft/40">
            <Upload className="h-5 w-5 text-accent" aria-hidden="true" />
            <span className="text-xs font-medium text-ink">Choose a .json file (max 5 MB)</span>
            <span className="text-[11px] text-ink-subtle">
              Expected shape: {`{ "company": "...", "filings": [...] }`}
            </span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        </div>

        <form onSubmit={handleSubmit} className="mt-4">
          <label htmlFor="json-paste-area" className="block text-xs font-medium text-ink">
            Or paste JSON directly
          </label>
          <textarea
            id="json-paste-area"
            rows={5}
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder='{ "company": "Example Pvt Ltd", "filings": [] }'
            className="mt-1.5 w-full rounded-md border border-line-strong bg-surface p-2.5 font-mono text-xs text-ink placeholder:text-ink-subtle"
          />

          {error && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-md border border-negative/30 bg-negative-soft px-3 py-2 text-xs text-negative"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <p>{error}</p>
            </div>
          )}

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-9 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-subtle"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-9 rounded-md bg-accent px-4 text-xs font-medium text-white transition-colors hover:bg-accent-hover"
            >
              Validate &amp; load
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
