import { defineConfig } from '@playwright/test';
import fs from 'node:fs';

const chromePath = '/usr/bin/google-chrome';
const hasSystemChrome = fs.existsSync(chromePath);
const isElectronRun = process.env.PW_ELECTRON === '1';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  expect: {
    timeout: 8_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: hasSystemChrome
      ? {
          executablePath: chromePath,
          args: ['--no-sandbox', '--disable-dev-shm-usage'],
        }
      : undefined,
  },
  webServer: isElectronRun
    ? undefined
    : {
        command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: true,
        timeout: 20_000,
      },
});
