import { Download, Eye, Paperclip } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilePreviewDialog, type PreviewableFile } from './file-preview-dialog';

/**
 * An attached file: its name opens it in a window inside the system (the window offers the download); a small icon beside it downloads it straight away.
 * With `labelled` (conversations) the name is plain text and two small buttons with words sit beside it: «View» and «Download».
 */
export function FileChip({ file, labelled = false }: { file: PreviewableFile; labelled?: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (labelled) {
    const button = 'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-link hover:bg-petrol-50';
    return (
      <span className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-neutral-50 ps-3 pe-1 text-xs">
        <Paperclip className="size-3.5 text-muted" aria-hidden />
        <span dir="ltr" className="max-w-[16rem] truncate">{file.name}</span>
        <button type="button" onClick={() => setOpen(true)} aria-label={t('files.viewNamed', { name: file.name })} className={button}><Eye className="size-3.5" aria-hidden />{t('files.view')}</button>
        <a href={file.downloadUrl} download aria-label={t('files.downloadNamed', { name: file.name })} className={button}><Download className="size-3.5" aria-hidden />{t('files.download')}</a>
        {open && <FilePreviewDialog file={file} onClose={() => setOpen(false)} />}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-50 ps-3 pe-1 text-xs">
      <button type="button" onClick={() => setOpen(true)} aria-label={t('files.viewNamed', { name: file.name })} className="inline-flex items-center gap-1.5 py-1 text-link hover:underline">
        <Paperclip className="size-3.5" aria-hidden />
        <span dir="ltr">{file.name}</span>
      </button>
      <a href={file.downloadUrl} download aria-label={t('files.downloadNamed', { name: file.name })} className="inline-flex items-center rounded-full p-1.5 text-link hover:bg-petrol-50">
        <Download className="size-3.5" aria-hidden />
      </a>
      {open && <FilePreviewDialog file={file} onClose={() => setOpen(false)} />}
    </span>
  );
}
