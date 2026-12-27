import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImportFileError, readImportFile, readImportSheets } from './read-sheet';
import { rowErrorMessage } from './row-error';
import type { ImportColumn, ImportSheet, PreparedRow, SheetRow } from './types';

export type ImportPhase = 'pick' | 'checking' | 'preview' | 'running' | 'done';
export interface ImportFailure {
  sheet?: string;
  rowNumber: number;
  message: string;
}

const CONCURRENCY = 3;

/** Runs the jobs a few at a time and reports progress after each one. */
async function runPool(jobs: (() => Promise<void>)[], onProgress: (done: number) => void): Promise<void> {
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++] as () => Promise<void>;
      await job();
      onProgress(++done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));
}

interface RunResult {
  failures: ImportFailure[];
}

/** Saves the valid rows a few at a time; a row that throws is reported, the others carry on. */
async function runRows(rows: PreparedRow[], describe: (error: unknown) => string, onProgress: (done: number) => void, option?: boolean): Promise<RunResult> {
  const failures: ImportFailure[] = [];
  await runPool(
    rows.map((row) => async () => {
      try {
        await (row.run as (option?: boolean) => Promise<void>)(option);
      } catch (error) {
        failures.push({ sheet: row.sheet, rowNumber: row.rowNumber, message: describe(error) });
      }
    }),
    onProgress,
  );
  return { failures: failures.sort((a, b) => a.rowNumber - b.rowNumber) };
}

/** A failed call refuses every row it was meant to save, each with the same message. */
async function commitAll(commit: BatchCommit, rows: PreparedRow[], describe: (error: unknown) => string): Promise<ImportFailure[]> {
  try {
    return (await commit(rows)).sort((a, b) => a.rowNumber - b.rowNumber);
  } catch (error) {
    return rows.map((r) => ({ sheet: r.sheet, rowNumber: r.rowNumber, message: describe(error) }));
  }
}

/** Saves every valid row in one go and returns the rows the server refused (for a list whose import is decided by the server as a whole). */
export type BatchCommit = (rows: PreparedRow[]) => Promise<ImportFailure[]>;

/**
 * pick a file → check every row → import the valid rows → report what failed.
 * With `commit` the valid rows are saved by that one call; otherwise each row runs by itself (`PreparedRow.run`), a few at a time.
 */
export function useImportFlow(source: { columns: ImportColumn[]; sheets?: ImportSheet[] }, prepare: (rows: SheetRow[]) => PreparedRow[] | Promise<PreparedRow[]>, onImported?: () => void, commit?: BatchCommit) {
  const { t, i18n } = useTranslation();
  const { sheets } = source;
  const columns = sheets ? sheets.flatMap((s) => s.columns) : source.columns;
  const describe = (error: unknown) => rowErrorMessage(t, error, columns, i18n.language);
  const [phase, setPhase] = useState<ImportPhase>('pick');
  const [fileError, setFileError] = useState<string | null>(null);
  const [rows, setRows] = useState<PreparedRow[]>([]);
  const [progress, setProgress] = useState(0);
  const [failures, setFailures] = useState<ImportFailure[]>([]);

  const choose = async (file: File) => {
    setPhase('checking');
    setFileError(null);
    try {
      setRows(await prepare(sheets ? await readImportSheets(file, sheets) : await readImportFile(file, columns)));
      setPhase('preview');
    } catch (error) {
      setFileError(error instanceof ImportFileError ? t(`dataExchange.file.${error.reason}`, { detail: error.detail }) : t('dataExchange.file.unreadable'));
      setPhase('pick');
    }
  };

  const start = async (option?: boolean) => {
    setPhase('running');
    setProgress(0);
    const valid = rows.filter((r) => r.run);
    setFailures(commit ? await commitAll(commit, valid, describe) : (await runRows(valid, describe, setProgress, option)).failures);
    setPhase('done');
    onImported?.();
  };

  const reset = () => {
    setPhase('pick');
    setRows([]);
    setFailures([]);
    setFileError(null);
  };

  return { phase, fileError, rows, valid: rows.filter((r) => r.run), invalid: rows.filter((r) => !r.run), progress, failures, choose, start, reset };
}
