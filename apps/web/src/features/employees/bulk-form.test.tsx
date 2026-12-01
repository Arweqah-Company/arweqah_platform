import { waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { serveAs } from '../../../test/employees-fixtures';
import { renderRoute } from '../../../test/render';
import { BulkForm, EMPTY_BULK } from './bulk-form';

describe('The bulk edit form: destination units (FR-93, FR-249)', () => {
  it('lists the units by the key a placement really needs (employees.assign_change), not by the key that only opens the request', async () => {
    const asked: (string | null)[] = [];
    serveAs(
      ['employees.view', 'employees.bulk_update', 'employees.assign_change'],
      http.get('*/api/lookups', () => HttpResponse.json({ relationTypes: [], countries: [], maritalStatuses: [], residencyStatuses: [], idTypes: [], contractTypes: [], gosiSystems: [], terminationReasons: [] })),
      http.get('*/api/lookups/companies', () => HttpResponse.json([])),
      http.get('*/api/lookups/org-nodes', ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('permission'));
        return HttpResponse.json([]);
      }),
    );
    renderRoute([{ path: '/x', element: <BulkForm values={{ ...EMPTY_BULK, companyId: 'c1' }} onChange={() => undefined} /> }], '/x');
    await waitFor(() => expect(asked).toEqual(['employees.assign_change']));
  });
});
