import { CorePermission as P, type IntegrationCatalogDto, type ProviderDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage, renderRoute } from '../../../test/render';
import { ProviderDialog } from './provider-dialog';
import { ProvidersPage } from './providers-page';
import { SettingsPage } from './settings-page';
import { TestDialog } from './test-dialog';

const KEYS = [P.IntegrationsGithubView, P.IntegrationsGithubEdit, P.IntegrationsGithubTest, P.IntegrationsGithubActivate, P.IntegrationsGithubExport];
const github = (over: Partial<ProviderDto> = {}): ProviderDto => ({ kind: 'github', providerKey: 'github', status: 'incomplete', isActive: false, values: { workflowFile: 'problem-fix.yml' }, secretsSet: [], missing: ['repository', 'token', 'callbackSecret'], invalid: [], testedAt: null, updatedAt: null, ...over });
const catalog = (providers: ProviderDto[]): IntegrationCatalogDto => ({ kind: 'github', providers, usingServerSettings: false });

function serve(providers: ProviderDto[], keys: string[] = KEYS) {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me(keys.map((key) => ({ key, scope: 'all' as const }))))),
    http.get('*/api/integrations/github', () => HttpResponse.json(catalog(providers))),
  );
}

describe('GitHub connection settings (FR-240)', () => {
  it('has its own tab in Settings, only for whoever may view it', async () => {
    serve([github()]);
    renderRoute([{ path: '/service-settings', element: <SettingsPage /> }], '/service-settings?tab=github');
    expect(await screen.findByRole('tab', { name: 'GitHub', selected: true })).toBeInTheDocument();
    expect(await screen.findByText('GitHub Actions (الحل التلقائي للمشاكل)')).toBeInTheDocument();
    expect(screen.getByText(/يتيح للمنصة بدء الحل التلقائي لبلاغات المشاكل/)).toBeInTheDocument();
  });

  it('shows no GitHub tab to someone without its view key', async () => {
    server.use(http.get('*/api/me', () => HttpResponse.json(me([{ key: P.IntegrationsEmailView, scope: 'all' as const }]))), http.get('*/api/integrations/email', () => HttpResponse.json({ kind: 'email', usingServerSettings: false, providers: [] })));
    renderRoute([{ path: '/service-settings', element: <SettingsPage /> }], '/service-settings');
    await screen.findByRole('tab', { name: 'البريد الإلكتروني' });
    expect(screen.queryByRole('tab', { name: 'GitHub' })).not.toBeInTheDocument();
  });

  it('opens, from the row, the numbered guide: the token, the shared secret, the GitHub secrets, and the meaning of the four values', async () => {
    serve([github()]);
    renderPage(<ProvidersPage kind="github" />);
    const row = await screen.findByRole('row', { name: /GitHub Actions/ });
    fireEvent.click(within(row).getByRole('button', { name: 'كيف أحصل على البيانات' }));
    const dialog = await screen.findByRole('dialog');
    const steps = within(dialog).getAllByRole('listitem');
    expect(steps).toHaveLength(6);
    expect(steps[1]).toHaveTextContent('Actions ← Read and write');
    expect(steps[1]).toHaveTextContent('صلاحية كتابة على المستودع');
    expect(steps[2]).toHaveTextContent('openssl rand -hex 32');
    expect(steps[2]).toHaveTextContent('PROBLEM_FIX_CALLBACK_SECRET');
    expect(steps[3]).toHaveTextContent('ANTHROPIC_API_KEY');
    expect(steps[3]).toHaveTextContent('FIX_BOT_TOKEN');
    expect(steps[3]).toHaveTextContent('Contents: Read and write');
    expect(within(dialog).getAllByRole('term')).toHaveLength(4);
    expect(within(dialog).getByText(/problem-fix\.yml/, { selector: 'dd' })).toBeInTheDocument();
  });

  it('shows a hint under each field and the guide button inside the edit window', async () => {
    server.use(http.get('*/api/me', () => HttpResponse.json(me(KEYS.map((key) => ({ key, scope: 'all' as const }))))));
    renderPage(<ProviderDialog kind="github" provider={github()} onClose={() => undefined} />);
    expect(await screen.findByLabelText('المستودع *')).toBeInTheDocument();
    expect(screen.getByText(/يُكتب بصيغة المالك\/الاسم/)).toBeInTheDocument();
    expect(screen.getByText(/بصلاحية «Actions: Read and write»/)).toBeInTheDocument();
    expect(screen.getByText(/يجب أن يطابق تمامًا السرّ PROBLEM_FIX_CALLBACK_SECRET/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'كيف أحصل على البيانات' }));
    expect(await screen.findByRole('dialog', { name: /كيف أحصل على البيانات/ })).toBeInTheDocument();
  });

  it('checks the repository and the file name while the person types', async () => {
    server.use(http.get('*/api/me', () => HttpResponse.json(me(KEYS.map((key) => ({ key, scope: 'all' as const }))))));
    renderPage(<ProviderDialog kind="github" provider={github()} onClose={() => undefined} />);
    fireEvent.change(await screen.findByLabelText('المستودع *'), { target: { value: '../etc/passwd' } });
    expect(await screen.findByText(/اكتب المستودع بصيغة المالك\/الاسم/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('ملف مسار العمل *'), { target: { value: '../x.yml' } });
    expect(await screen.findByText(/اكتب اسم الملف فقط/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('المستودع *'), { target: { value: 'Acme/platform' } });
    await waitFor(() => expect(screen.queryByText(/اكتب المستودع بصيغة المالك\/الاسم/, { selector: 'p' })).not.toBeInTheDocument());
  });

  it('tries the connection with one request and says what GitHub found', async () => {
    server.use(http.post('*/api/integrations/github/github/test', () => HttpResponse.json({ ok: true, message: null, text: 'Acme/platform' })));
    renderPage(<TestDialog kind="github" providerKey="github" providerName="GitHub Actions" onClose={() => undefined} />);
    expect(screen.getByText(/يسأل GitHub عن المستودع وعن ملف مسار العمل/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'شغّل التجربة' }));
    expect(await screen.findByText(/قبل GitHub المفتاح/)).toBeInTheDocument();
  });

  it('shows what GitHub refused, without the token', async () => {
    server.use(http.post('*/api/integrations/github/github/test', () => HttpResponse.json({ ok: false, message: 'GitHub answered 401: Bad credentials', text: null })));
    renderPage(<TestDialog kind="github" providerKey="github" providerName="GitHub Actions" values={{ token: 'ghp_secret' }} onClose={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'شغّل التجربة' }));
    expect(await screen.findByText(/GitHub answered 401/)).toBeInTheDocument();
    expect(screen.queryByText(/ghp_secret/)).not.toBeInTheDocument();
  });
});
