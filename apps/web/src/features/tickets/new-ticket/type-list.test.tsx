import type { CatalogDeskDto, CatalogTypeDto } from '@arweqah-platform/shared';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderPage } from '../../../../test/render';
import { TypeList, type TypeEntry } from './type-list';

const desk = { deskId: 'd1', nameAr: 'قسم الموارد البشرية والخدمات الإدارية', nameEn: 'HR', descriptionAr: null, descriptionEn: null, unavailableReason: null, minLeadDays: 0, types: [] } as CatalogDeskDto;
const type = (id: string, nameAr: string, descriptionAr: string | null) => ({ id, nameAr, nameEn: nameAr, descriptionAr, descriptionEn: null, instructionsAr: null, instructionsEn: null, isPersonal: false, dueDays: 1, handlers: [], available: true, fields: [], requesterKinds: ['person'] }) as CatalogTypeDto;
const entries: TypeEntry[] = [
  { desk, type: type('t1', 'بلاغ صيانة عاجل', 'الإبلاغ عن عطل أو مشكلة تؤثر على العمل وتحتاج معالجة فورية') },
  { desk, type: type('t2', 'طلب نظافة إضافية', null) },
];

describe('FR-230 compact list: description under the kind', () => {
  it('shows the description, not the department, when one department is chosen; the department stands in for a missing description', () => {
    renderPage(<TypeList entries={entries} showDesk={false} onChoose={() => undefined} />);
    expect(screen.getByText('الإبلاغ عن عطل أو مشكلة تؤثر على العمل وتحتاج معالجة فورية')).toBeInTheDocument();
    expect(screen.getAllByText(desk.nameAr)).toHaveLength(1);
  });

  it('puts the department before the description when every department is listed', () => {
    renderPage(<TypeList entries={entries} showDesk onChoose={() => undefined} />);
    expect(screen.getByText(`${desk.nameAr} · الإبلاغ عن عطل أو مشكلة تؤثر على العمل وتحتاج معالجة فورية`)).toBeInTheDocument();
    expect(screen.getByText(desk.nameAr)).toBeInTheDocument();
  });

  it('keeps the line to one row with an ellipsis', () => {
    renderPage(<TypeList entries={entries} showDesk={false} onChoose={() => undefined} />);
    expect(screen.getByText(/الإبلاغ عن عطل/)).toHaveClass('truncate');
  });
});
