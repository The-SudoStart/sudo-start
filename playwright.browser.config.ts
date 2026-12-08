import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:3000', browserName: 'chromium', channel: 'chromium' },
  webServer: {
    command: 'pnpm dev --hostname 127.0.0.1',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_EMAILJS_SERVICE_ID: 'service_browser_test',
      NEXT_PUBLIC_EMAILJS_TEMPLATE_ID: 'template_browser_test',
      NEXT_PUBLIC_EMAILJS_PUBLIC_KEY: 'public_browser_test',
    },
  },
});
