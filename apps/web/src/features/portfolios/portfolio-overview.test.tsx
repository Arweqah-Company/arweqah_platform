import type { PortfolioProjectRowDto } from '@arweqah-platform/shared';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderPage } from '../../../test/render';
import { byStage, lateCount, PortfolioOverview } from './portfolio-overview';

const row = (over: Partial<PortfolioProjectRowDto>): PortfolioProjectRowDto => ({ id: 'a', name: 'x', manager: null, stage: 0, progress: 50, planned: 50, health: 'on_track', contractValue: 0, spent: 0, ...over });
const projects = [row({ id: '1', stage: 0 }), row({ id: '2', stage: 2, progress: 20, planned: 40 }), row({ id: '3', stage: 2, planned: 55 })];
const stats = { projects: 3, running: 3, avgProgress: 40, avgPlanned: 50, contractValue: 0, spent: 0, onTrack: 2, atRisk: 1, offTrack: 0 };

describe('The portfolio overview cards (FR-263)', () => {
  it('counts the projects of every stage, zeros included, and the late ones', () => {
    expect(byStage(projects)).toEqual([1, 0, 2, 0, 0]);
    expect(lateCount(projects)).toBe(1);
  });

  it('shows the health bar, the late line and the five stage rows', async () => {
    renderPage(<PortfolioOverview stats={stats} projects={projects} />);
    expect(await screen.findByRole('img', { name: 'حالة المشاريع: في المسار: 2, في خطر: 1, خارج المسار: 0' })).toBeInTheDocument();
    expect(screen.getByText('1 مشروع متأخر عن المخطط بأكثر من 10 نقاط')).toBeInTheDocument();
    const stageCard = screen.getByRole('region', { name: 'المشاريع حسب المرحلة' });
    expect(within(stageCard).getAllByRole('listitem')).toHaveLength(5);
    expect(within(stageCard).getByText('3. التنفيذ').closest('li')).toHaveTextContent('2');
  });
});
