import { Download, Paperclip } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilePreviewDialog, type PreviewableFile } from './file-preview-dialog';

/** An attached file: its name opens it in a window inside the system (the window offers the download); a small icon beside it downloads it straight away. */
export function FileChip({ file }: { file: PreviewableFile }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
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
