import { ALL_PROJECT_KEYS, type MyProjectKeysDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { projectWorld } from './helpers/project-world';
import { useTestApp } from './setup/test-app';

describe('My project keys, for the user manual (FR-288)', () => {
  const t = useTestApp();

  it('FR-288: a project manager gets the keys of their team role, each once, sorted', async () => {
    const { agent } = await projectWorld(t, 'مشروع المفاتيح');
    const body = (await agent.get('/api/project-keys/mine').expect(200)).body as MyProjectKeysDto;
    expect(body.keys).toContain('projects.plan.view');
    expect(new Set(body.keys).size).toBe(body.keys.length);
    expect(body.keys.every((k) => ALL_PROJECT_KEYS.includes(k))).toBe(true);
    expect([...body.keys].sort()).toEqual(body.keys);
  });

  it('FR-288: someone on no project team gets an empty list (nothing of another person\'s projects)', async () => {
    const { maker } = await projectWorld(t, 'مشروع آخر');
    expect(((await maker.get('/api/project-keys/mine').expect(200)).body as MyProjectKeysDto).keys).toEqual([]);
  });

  it('FR-288: no session, no answer (401)', async () => {
    const anonymous = (await import('supertest')).default(t.app.getHttpServer());
    await anonymous.get('/api/project-keys/mine').expect(401);
  });
});
