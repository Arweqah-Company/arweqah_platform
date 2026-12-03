import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test/render';
import { SidebarNav } from './sidebar-nav';
import { projectsFeature } from '@/features/projects';
import { portfoliosFeature } from '@/features/portfolios';

const items = [...(projectsFeature.nav ?? []), ...(portfoliosFeature.nav ?? [])];

describe('Sidebar: only the page you are on is marked (project management menu)', () => {
  it('marks «Portfolios», not «Projects», on /projects/portfolios', () => {
    renderRoute([{ path: '*', element: <SidebarNav items={items} locked={false} collapsed={false} onNavigate={() => undefined} /> }], '/projects/portfolios');
    const links = screen.getAllByRole('link');
    const current = links.filter((l) => l.getAttribute('aria-current') === 'page').map((l) => l.getAttribute('href'));
    expect(current).toEqual(['/projects/portfolios']);
  });
});
