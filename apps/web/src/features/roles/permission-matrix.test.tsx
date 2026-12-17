import type { PermissionCatalogGroup, PermissionGrant } from '@arweqah-platform/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { chooseOption, optionLabels } from '../../../test/select';
import { PermissionMatrix } from './permission-matrix';

const catalog: PermissionCatalogGroup[] = [
  { module: 'employees', permissions: [
    { key: 'employees.view', module: 'employees', labelAr: 'عرض الموظفين', labelEn: 'View employees', scopes: ['own', 'unit', 'subtree', 'company', 'all'] },
    { key: 'employees.create', module: 'employees', labelAr: 'إضافة موظفين', labelEn: 'Add employees', scopes: ['company', 'all'] },
  ] },
  { module: 'audit', permissions: [{ key: 'audit.view', module: 'audit', labelAr: 'عرض سجل التدقيق', labelEn: 'View audit log', scopes: ['all'] }] },
];

function Harness({ onChange }: { onChange: (grants: PermissionGrant[]) => void }) {
  const [grants, setGrants] = useState<PermissionGrant[]>([]);
  return <PermissionMatrix catalog={catalog} grants={grants} onChange={(g) => { setGrants(g); onChange(g); }} />;
}

describe('Permission matrix (FR-47)', () => {
  it('searches the permissions by label, key or module and keeps the ticks of what is hidden', () => {
    render(<Harness onChange={() => undefined} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'عرض الموظفين' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'ابحث في الصلاحيات' }), { target: { value: 'التدقيق' } });
    expect(screen.queryByRole('checkbox', { name: 'عرض الموظفين' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'عرض سجل التدقيق' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'ابحث في الصلاحيات' }), { target: { value: 'employees.create' } });
    expect(screen.getByRole('checkbox', { name: 'إضافة موظفين' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'ابحث في الصلاحيات' }), { target: { value: 'zzz' } });
    expect(screen.getByText('لا صلاحيات مطابقة للبحث.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'ابحث في الصلاحيات' }), { target: { value: '' } });
    expect(screen.getByRole('checkbox', { name: 'عرض الموظفين' })).toBeChecked();
  });

  it('selects every permission at its widest scope, and clears them all again', () => {
    let latest: PermissionGrant[] = [];
    render(<Harness onChange={(g) => { latest = g; }} />);
    fireEvent.click(screen.getByRole('button', { name: 'تحديد كل الصلاحيات' }));
    expect(latest).toEqual([{ key: 'employees.view', scope: 'all' }, { key: 'employees.create', scope: 'all' }, { key: 'audit.view', scope: 'all' }]);
    expect(screen.getByRole('checkbox', { name: 'عرض سجل التدقيق' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'إلغاء كل التحديد' }));
    expect(latest).toEqual([]);
    expect(screen.getByRole('checkbox', { name: 'عرض الموظفين' })).not.toBeChecked();
  });

  it('has a tick box beside each module that selects, half-selects and clears just that module (FR-47)', () => {
    let latest: PermissionGrant[] = [];
    render(<Harness onChange={(g) => { latest = g; }} />);
    const employees = screen.getAllByRole('checkbox', { name: /تحديد كل صلاحيات/ })[0]! as HTMLInputElement;
    fireEvent.click(employees);
    expect(latest).toEqual([{ key: 'employees.view', scope: 'all' }, { key: 'employees.create', scope: 'all' }]);
    expect(employees).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'عرض سجل التدقيق' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'إضافة موظفين' }));
    expect(employees.indeterminate).toBe(true);
    fireEvent.click(employees);
    expect(latest).toEqual([{ key: 'employees.view', scope: 'all' }, { key: 'employees.create', scope: 'all' }]);
    fireEvent.click(employees);
    expect(latest).toEqual([]);
  });

  it('keeps the scope already chosen when a module is selected as a whole', () => {
    let latest: PermissionGrant[] = [];
    function Held() {
      const [grants, setGrants] = useState<PermissionGrant[]>([{ key: 'employees.view', scope: 'unit' }]);
      return <PermissionMatrix catalog={catalog} grants={grants} onChange={(g) => { setGrants(g); latest = g; }} />;
    }
    render(<Held />);
    fireEvent.click(screen.getAllByRole('checkbox', { name: /تحديد كل صلاحيات/ })[0]!);
    expect(latest).toContainEqual({ key: 'employees.view', scope: 'unit' });
    expect(latest).toContainEqual({ key: 'employees.create', scope: 'all' });
  });

  it('offers no select-all when the matrix is read-only', () => {
    render(<PermissionMatrix catalog={catalog} grants={[]} onChange={() => undefined} disabled />);
    expect(screen.queryByRole('button', { name: 'تحديد كل الصلاحيات' })).not.toBeInTheDocument();
  });

  it('offers how many levels of units below the permission reaches, for a permission that allows subtree (FR-80)', async () => {
    render(<PermissionMatrix catalog={catalog} grants={[{ key: 'employees.view', scope: 'unit' }]} onChange={() => undefined} />);
    const labels = await optionLabels(screen.getByLabelText(/النطاق: عرض الموظفين/));
    expect(labels).toEqual(['سجله فقط', 'وحدته', 'وحدته ومستوى واحد تحتها', 'وحدته ومستويان تحتها', 'وحدته وثلاثة مستويات تحتها', 'وحدته وأربعة مستويات تحتها', 'وحدته وخمسة مستويات تحتها', 'وحدته وما تحتها', 'شركته كاملة', 'كل الشركات']);
  });

  it('gives no depth for a permission that does not allow subtree, and sends the depth chosen', async () => {
    let latest: PermissionGrant[] = [];
    const depthCatalog: PermissionCatalogGroup[] = [{ module: 'org', permissions: [
      { key: 'org.view', module: 'org', labelAr: 'عرض الهيكل', labelEn: 'View structure', scopes: ['unit', 'subtree', 'company', 'all'] },
      { key: 'org.edit', module: 'org', labelAr: 'تعديل الهيكل', labelEn: 'Edit structure', scopes: ['unit', 'company'] },
    ] }];
    function Both() {
      const [grants, setGrants] = useState<PermissionGrant[]>([{ key: 'org.view', scope: 'unit' }, { key: 'org.edit', scope: 'unit' }]);
      return <PermissionMatrix catalog={depthCatalog} grants={grants} onChange={(g) => { setGrants(g); latest = g; }} />;
    }
    render(<Both />);
    expect(await optionLabels(screen.getByLabelText(/النطاق: تعديل الهيكل/))).toEqual(['وحدته', 'شركته كاملة']);
    await chooseOption(screen.getByLabelText(/النطاق: عرض الهيكل/), 'subtree:1');
    await waitFor(() => expect(latest).toContainEqual({ key: 'org.view', scope: 'subtree:1' }));
  });
});
