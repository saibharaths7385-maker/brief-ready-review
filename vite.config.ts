import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const base = process.env.GITHUB_PAGES === 'true'
  ? (process.env.VITE_BASE_PATH || '/BriefReady/')
  : '/';

export default defineConfig({
  base,
  plugins: [react()],
  /* Serve/preview on any host so the workspace preview proxy and any LAN
     address can reach the app; no origin allowlist. */
  server: { host: '0.0.0.0', port: 5173, strictPort: true, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, strictPort: true, allowedHosts: true },
  build: {
    /* The initial download is split so a slow laptop is not made to parse the
       analysis engine before the first screen paints: React, the animation
       library, zod, the language tables and the deterministic engine each get
       their own cacheable chunk, and every page is already lazy-loaded. */
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules')) {
            if (id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('/react') || id.includes('scheduler')) return 'vendor-react';
            if (id.includes('zod')) return 'vendor-zod';
            if (id.includes('lucide-react')) return 'vendor-icons';
            return 'vendor';
          }
          if (id.includes('/src/engine/')) return 'engine';
          /* `i18n/coverage.ts` is the one module in `src/i18n/` that reads the
             engine's language tables; leaving it in the `language` chunk made
             Rollup report `Circular chunk: language -> engine -> language`
             because the engine already depends on the i18n catalogs. It is
             grouped with the engine it describes, which removes the cycle. */
          if (id.includes('/src/i18n/coverage.ts')) return 'engine';
          if (id.includes('/src/i18n/') || id.includes('/src/voice/')) return 'language';
          return undefined;
        }
      }
    },
    chunkSizeWarningLimit: 700
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
    restoreMocks: true
  }
});
