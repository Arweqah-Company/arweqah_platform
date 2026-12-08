import { EMPLOYEE_DEFAULT_PERMISSIONS, type LookupsDto, type MeDto, type MyAccessDto, type PermissionCatalogGroup, type PermissionGrant, type RoleDto, widestScope } from '@arweqah-platform/shared';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

/** A signed-in employee: the Employee role's own-account and ticket keys, plus what the test adds. */
const EMPLOYEE_KEYS: PermissionGrant[] = EMPLOYEE_DEFAULT_PERMISSIONS;

/** What `/api/me/access` answers: the grants of the last `me(...)` a test built, unless a test serves its own `access(...)`. */
let granted: PermissionGrant[] = EMPLOYEE_KEYS;

/** The answer of `GET /me/access` for these grants (labels are the keys; no roles, nothing hidden). */
export const access = (grants: PermissionGrant[] = granted): MyAccessDto => {
  // Like the API, one entry per key at the widest scope the person holds it at.
  const scopes = new Map<string, PermissionGrant['scope'][]>();
  for (const g of grants) scopes.set(g.key, [...(scopes.get(g.key) ?? []), g.scope]);
  return {
    roles: [],
    adminRolesHidden: false,
    grants: [...scopes].map(([key, list]) => ({ key, module: key.split('.')[0] ?? key, labelAr: key, labelEn: key, scope: widestScope(list) as PermissionGrant['scope'], sources: [] })),
  };
};

/** `adminMode`: the session has platform admin mode switched on (the administration buttons of ordinary pages show only then); `without`: key prefixes (such as `tasks.`) taken out of the Employee baseline. */
export const me = (permissions: PermissionGrant[] = [], options: { adminMode?: boolean; without?: string[] } = {}): MeDto => {
  granted = [...EMPLOYEE_KEYS.filter((p) => !options.without?.some((prefix) => p.key.startsWith(prefix))), ...permissions];
  return {
  id: 'u1',
  employeeId: null,
  photoFileId: null,
  maxUploadMb: 10,
  name: 'سارة أحمد',
  email: 'sara@arweqah.sa',
  locale: 'ar',
  theme: 'system',
  isActive: true,
  authenticatorEnabled: true,
  verifiedBefore: true,
  mfaVerified: true,
  impersonation: null,
  impersonationEnabled: false,
  agentEnabled: true,
  adminModeCodeRequired: true,
  adminMode: { available: options.adminMode === true, active: options.adminMode === true, expiresAt: null },
  trustedDevicesEnabled: false,
  roles: [],
  placement: { companyId: null, orgNodeId: null, managerId: null },
  createdAt: new Date(0).toISOString(),
  hiddenPages: [],
  listSettings: {},
  };
};

export const catalog: PermissionCatalogGroup[] = [
  {
    module: 'employees',
    permissions: [
      { key: 'employees.view', module: 'employees', labelAr: 'عرض الموظفين', labelEn: 'View employees', scopes: ['own', 'unit', 'subtree', 'company', 'all'] },
    ],
  },
];

export const roles: RoleDto[] = [
  { id: 'r1', nameAr: 'مدير النظام', nameEn: 'System Admin', description: null, isSystem: true, assignment: 'manual', autoRule: null, jobTitleId: null, orgNodeId: null, origin: null, permissions: [], usersCount: 1 },
];

const item = (code: string, nameAr: string, nameEn: string, sortOrder = 1) => ({ id: `id-${code}`, code, name: nameAr, nameAr, nameEn, sortOrder });

/** A small but realistic set of option lists, with the flags the employee form is built from. */
export const lookups: LookupsDto = {
  relationTypes: [{ ...item('employee', 'موظف', 'Employee'), limitedAccess: false }],
  countries: [{ ...item('SA', 'السعودية', 'Saudi Arabia'), isoCode: 'SA', currencyCode: 'SAR', currencyName: 'ريال سعودي' }],
  maritalStatuses: [item('married', 'متزوج', 'Married')],
  residencyStatuses: [item('citizen', 'مواطن', 'Citizen')],
  idTypes: [{ ...item('national_id', 'هوية وطنية', 'National ID'), requiresCountry: false, rules: [] }],
  contractTypes: [
    { ...item('fixed_term', 'محدد المدة', 'Fixed-Term'), requiresEndDate: true, isOther: false },
    { ...item('other', 'أخرى', 'Other', 2), requiresEndDate: false, isOther: true },
  ],
  gosiSystems: [item('new_system', 'النظام الجديد', 'New System')],
  terminationReasons: [{ ...item('resignation', 'استقالة', 'Resignation'), isOther: false }],
};

export const companyOptions = [{ id: 'company-1', code: 'ARW', nameAr: 'أروقة الريادة', nameEn: 'Arweqah Alreyadah' }];

/** Handlers shared by component tests; individual tests override with server.use(...). */
export const server = setupServer(
  http.get('*/api/me', () => HttpResponse.json(me())),
  http.get('*/api/me/access', () => HttpResponse.json(access())),
  http.get('*/api/task-notice-settings', () => HttpResponse.json({ channel: 'in_app', digestEnabled: true, digestHour: 8, remindersEnabled: true })),
  http.get('*/api/permissions/catalog', () => HttpResponse.json(catalog)),
  http.get('*/api/roles', () => HttpResponse.json(roles)),
  http.get('*/api/lookups', () => HttpResponse.json(lookups)),
  http.get('*/api/lookups/companies', () => HttpResponse.json(companyOptions)),
  // The title picker (a reporting line) searches the job titles; no title unless a test says so.
  http.get('*/api/org/job-titles', () => HttpResponse.json({ items: [], total: 0, page: 1, pageSize: 20 })),
  // Translation is off unless a test turns it on, so typing Arabic never fills an English field by itself.
  // A browser nobody trusted: the e-mail alone does not sign in.
  http.post('*/api/auth/totp/trusted-sign-in', () => HttpResponse.json({ message: 'x' }, { status: 401 })),
  http.post('*/api/translate', () => HttpResponse.json({ statusCode: 502, code: 'TRANSLATION_UNAVAILABLE', message: 'Translation is not available' }, { status: 502 })),
);
