import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

/** Puts each artifact picture beside its platform picture (artifact on the left) with the page name above. */
const dir = join(import.meta.dirname, '..', 'compare-out');
const out = join(dir, 'side-by-side');
mkdirSync(out, { recursive: true });
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const stems = readdirSync(dir).filter((f) => f.endsWith('.artifact.png') && (!only || only.test(f))).map((f) => f.replace('.artifact.png', ''));
const uri = (f) => `data:image/png;base64,${readFileSync(join(dir, f)).toString('base64')}`;
const browser = await chromium.launch();
for (const stem of stems) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
  const dark = stem.endsWith('dark');
  await page.setContent(`<body style="margin:0;font:14px sans-serif;background:${dark ? '#000' : '#888'};color:#fff"><div style="padding:8px">${stem}</div><div style="display:flex;gap:12px;align-items:flex-start;padding:0 8px 8px"><figure style="margin:0"><figcaption>artifact</figcaption><img src="${uri(`${stem}.artifact.png`)}"></figure><figure style="margin:0"><figcaption>platform</figcaption><img src="${uri(`${stem}.platform.png`)}"></figure></div></body>`);
  await page.screenshot({ path: join(out, `${stem}.png`), fullPage: true });
  await page.close();
}
await browser.close();
console.log(stems.length);
