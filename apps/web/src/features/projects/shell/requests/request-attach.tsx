import type { ProjectRequestDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useMaxUploadBytes } from '@/shared/lib/use-max-upload';
import { useUploader } from '@/shared/lib/use-uploader';
import { Alert, FileDropzone } from '@/shared/ui';
import { useRequestCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

/** Adds files to an open request: each is uploaded, then attached to the request by its id (needs the attach key). */
export function RequestAttach({ projectId, request }: { projectId: string; request: ProjectRequestDto }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const call = useRequestCall(projectId);
  const max = useMaxUploadBytes();
  const uploader = useUploader({
    files: [],
    max: 10,
    onChange: async (stored) => {
      try {
        for (const file of stored) await call.mutateAsync({ id: request.id, path: '/files', body: { fileId: file.id } });
        toast.success(t('requests.attached'));
      } catch (error) {
        toast.error(errorMessage(tc, error));
      }
    },
  });
  if (!can(PROJECT_KEYS.reqAttach) || !request.holder) return null;
  return (
    <div className="grid gap-2">
      <FileDropzone compact multiple maxBytes={max} busy={uploader.busy || call.isPending} onFiles={(f) => void uploader.pick(f)} label={t('requests.attachments')} />
      {uploader.error && <Alert tone="danger">{uploader.error}</Alert>}
    </div>
  );
}
