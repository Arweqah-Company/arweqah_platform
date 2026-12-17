import { CorePermission, type ProjectDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Can, usePermissions } from '@/core/permissions/can';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import { useListPage } from '@/shared/lib/use-list-page';
import { Button, DataTable, ListToolbar, PageHeader } from '@/shared/ui';
import { useProjectOptions, useProjects } from './api';
import { projectQuery, useProjectColumns, useProjectFilterFields } from './project-list';
import { useProjectsImport } from './projects-import';
import { ProjectRowActions, type ProjectDialogState } from './project-row-actions';
import { ProjectsDialogs } from './projects-dialogs';

function ProjectsExchange({ rows }: { rows: ProjectDto[] }) {
  const { exportColumns } = useProjectColumns();
  const importing = useProjectsImport();
  return <ExchangeButtons permissions={{ export: CorePermission.ProjectsExport, import: CorePermission.ProjectsImport }} importing={importing} exporting={{ columns: exportColumns, filename: 'projects', pageRows: rows, total: rows.length, loadAll: async () => rows }} />;
}

/** The projects: search by name, code, client, manager or portfolio, filters by portfolio, stage, status, manager, client and start dates (all applied by the API), table or cards, export. A click on a row opens the project's facts; the project's interior comes in phase 2. */
export function ProjectsPage() {
  const { t } = useTranslation('projects');
  const list = useListPage('projects');
  const options = useProjectOptions();
  const projects = useProjects(projectQuery(list.term, list.filters.values));
  const fields = useProjectFilterFields(options.data);
  const { columns } = useProjectColumns();
  const [open, setOpen] = useState<ProjectDialogState>(null);
  const navigate = useNavigate();
  const { can } = usePermissions();
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} actions={<Can permission={CorePermission.ProjectsCreate}><Button onClick={() => setOpen({ kind: 'edit', project: null })}><Plus className="size-4" aria-hidden />{t('add')}</Button></Can>} />
      <DataTable<ProjectDto>
        listKey="projects"
        caption={t('title')}
        view={list.view}
        toolbar={<ListToolbar listKey="projects" {...list.toolbar({ label: t('searchLabel'), placeholder: t('searchPlaceholder') }, fields)} actions={<ProjectsExchange rows={projects.data ?? []} />} />}
        rows={projects.data}
        empty={t('emptyList')}
        isLoading={projects.isPending}
        error={projects.error}
        rowKey={(p) => p.id}
        onRowClick={(p) => (can(CorePermission.ProjectsOverviewView) ? navigate(`/projects/${p.id}`) : setOpen({ kind: 'details', project: p }))}
        actions={(p) => <ProjectRowActions project={p} onOpen={setOpen} />}
        columns={columns}
      />
      <ProjectsDialogs open={open} setOpen={setOpen} />
    </>
  );
}
