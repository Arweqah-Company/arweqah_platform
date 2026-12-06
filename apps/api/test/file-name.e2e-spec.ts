import { describe, expect, it } from 'vitest';
import { useTestApp } from './setup/test-app';

const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');

describe('The name a file is saved under (FR-272 j-9)', () => {
  const t = useTestApp();

  it('FR-272: a file keeps the Arabic name it was uploaded with, and a plain name is untouched', async () => {
    const user = await t.factories.signIn(await t.factories.user());
    const arabic = (await user.post('/api/files').attach('file', PNG, 'هوية المشروع.png').expect(201)).body;
    expect(arabic.originalName).toBe('هوية المشروع.png');
    const plain = (await user.post('/api/files').attach('file', PNG, 'brand-é.png').expect(201)).body;
    expect(plain.originalName).toBe('brand-é.png');
  });
});
