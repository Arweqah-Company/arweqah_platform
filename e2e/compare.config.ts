import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** The visual comparison of the project pages with the design artifact (not part of the suite): `npx playwright test -c compare.config.ts`. */
export default defineConfig({ ...base, testDir: './compare', testMatch: undefined, projects: [{ name: 'compare' }], retries: 0, reporter: 'list', timeout: 600_000 });
