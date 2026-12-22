import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'jasonfit-api',
    compatibilityDate: '2026-12-20',
    entrypoint,
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    env: {
      DB: bindings.d1({
        id: '5a42baeb-b86a-4403-b851-af15eeacac69',
        name: 'jasonfit-db',
      }),
      MEDIA: bindings.r2({
        name: 'jasonfit-media',
      }),
      AI: bindings.ai(),
      ALLOWED_ORIGINS: bindings.text(
        'https://jasonfit.vercel.app,http://localhost:5173,http://localhost:4173'
      ),
      API_KEY: bindings.secret(),
    },
  },
});
