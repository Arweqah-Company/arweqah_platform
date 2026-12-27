import type { CareerContentImportResultDto, CareerTitleListItemDto, Paginated } from '@arweqah-platform/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/core/api/api-client';
import { MAX_EXPORT_ROWS, type ImportSheet, type PreparedRow, type SheetRow } from '@/shared/data-exchange/types';
import type { ImportFailure } from '@/shared/data-exchange/use-import-flow';
import { fetchAllPages } from '@/shared/lib/fetch-all-pages';
import { CAREER_LIST_KEY, CAREER_TITLES_KEY, importCareerContent } from './api';
import { CODE, toTitles, type TitleRows } from './content-import-rows';
import { contentSheets } from './content-import-sheets';

/** The codes of the titles, for the drop-down of the first column of every sheet. */
function useTitleCodes(): string[] {
  const { data } = useQuery({
    queryKey: [CAREER_TITLES_KEY, 'codes'],
    staleTime: 60_000,
    queryFn: () => fetchAllPages<CareerTitleListItemDto>((page, pageSize) => apiClient.get<Paginated<CareerTitleListItemDto>>('/career/titles', { page, pageSize }), MAX_EXPORT_ROWS),
  });
  return (data ?? []).flatMap((title) => (title.code ? [title.code] : []));
}

function useContentSheets() {
  const { t } = useTranslation('career-profile');
  const { t: tc } = useTranslation();
  const codes = useTitleCodes();
  const specs = contentSheets([tc('dataExchange.yesWords').split(',')[0] as string, tc('dataExchange.noWords').split(',')[0] as string]);
  const headers = Object.fromEntries(specs.map((spec) => [spec.id, Object.fromEntries([[CODE, t('import.titleCode')], ...spec.columns.map((c) => [c.id, t(`contentImport.columns.${spec.id}.${c.id}`)])])]));
  const sheets: ImportSheet[] = specs.map((spec) => ({
    id: spec.id,
    name: t(`contentImport.sheets.${spec.id}`),
    columns: [{ id: CODE, header: t('import.titleCode'), required: true, options: codes }, ...spec.columns.map((c) => ({ ...c, header: headers[spec.id]?.[c.id] as string }))],
  }));
  return { specs, sheets, headers };
}

/** Sends each right title to the server, one at a time, and keeps the answer (or the failed call). */
async function sendAll(titles: TitleRows[], dryRun: boolean, versions?: Map<TitleRows, number>): Promise<Map<TitleRows, CareerContentImportResultDto | null>> {
  const answers = new Map<TitleRows, CareerContentImportResultDto | null>();
  for (const title of titles) {
    if (!title.content) continue;
    answers.set(title, await importCareerContent({ titleCode: title.titleCode, content: title.content, dryRun, expectedVersion: versions?.get(title) }).catch(() => null));
  }
  return answers;
}

/**
 * Import of the content of the titles from one workbook (FR-290): a sheet per list. The preview is the server's dry run; what the file
 * fills replaces that of the title.
 */
export function useContentImport() {
  const { t } = useTranslation('career-profile');
  const { t: tc } = useTranslation();
  const client = useQueryClient();
  const { specs, sheets, headers } = useContentSheets();
  const sent = useRef<TitleRows[]>([]);
  const versions = useRef(new Map<TitleRows, number>());
  const [note, setNote] = useState<string | undefined>();
  const reason = (answer: CareerContentImportResultDto | null) => (!answer ? t('contentImport.failed') : answer.reason ? t(`import.reason.${answer.reason}`) : '');
  const summary = (answers: Map<TitleRows, CareerContentImportResultDto | null>) => {
    const changed = [...answers].filter(([, a]) => a?.status === 'updated').map(([title]) => `${title.titleCode} (${title.filled.map((sheet) => t(`contentImport.parts.${sheet}`)).join(t('contentImport.comma'))})`);
    return changed.length ? t('contentImport.preview', { count: changed.length, titles: changed.join(' · ') }) : t('contentImport.nothing');
  };

  const prepare = async (rows: SheetRow[]): Promise<PreparedRow[]> => {
    const titles = toTitles(rows, { specs, headers, t, tc });
    const answers = await sendAll(titles, true);
    for (const [title, answer] of answers) if (!answer || answer.status === 'rejected') for (const row of title.rows) row.errors.push(reason(answer));
    versions.current = new Map([...answers].flatMap(([title, a]) => (a?.version === undefined ? [] : [[title, a.version] as const])));
    sent.current = titles.filter((title) => title.rows.every((r) => r.errors.length === 0));
    setNote(summary(answers));
    return titles.flatMap((title) => title.rows.map((row) => ({ ...row, run: row.errors.length ? undefined : async () => undefined })));
  };

  const commit = async (): Promise<ImportFailure[]> => {
    const answers = await sendAll(sent.current, false, versions.current);
    return [...answers].flatMap(([title, answer]) => (!answer || answer.status === 'rejected' ? title.rows.map(({ sheet, rowNumber }) => ({ sheet, rowNumber, message: reason(answer) })) : []));
  };

  return {
    filename: 'career-content',
    columns: [],
    sheets,
    prepare,
    commit,
    previewNote: note,
    title: t('contentImport.title'),
    description: t('contentImport.description'),
    onImported: () => void Promise.all([CAREER_TITLES_KEY, CAREER_LIST_KEY, 'career-profile'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  };
}
