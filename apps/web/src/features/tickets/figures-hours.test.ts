import i18n from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';
import ar from './i18n/ar.json';

beforeAll(async () => {
  await i18n.init({ lng: 'ar', resources: { ar: { tickets: ar } } });
});

describe('Task hours on the figures page (FR-302)', () => {
  it('says zero hours when no time was logged, never the key', () => {
    expect(i18n.t('figures.hours', { ns: 'tickets', count: 0 })).toBe('0 ساعة');
  });
});
