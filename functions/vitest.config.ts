import { defineConfig } from 'vitest/config';
// The bundle defines the same (esbuild.config.mjs).
import { mailLogo } from './mailLogo.mjs';

export default defineConfig({
  define: { MAIL_LOGO: JSON.stringify(mailLogo()) },
  test: {
    environment: 'node',
    testTimeout: 20000,
  },
});
