import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { activitySearchPlugin } from './server/activitySearch.ts'
import { createLocalCatalogStore, localHseCatalogPlugin } from './server/hseCatalog.ts'
import { join } from 'node:path'

export default defineConfig(({ mode }) => {
  const root = process.cwd()
  const env = loadEnv(mode, root, 'OPENAI_')
  const loadCatalog = createLocalCatalogStore(root)
  return {
    plugins: [
      react(), localHseCatalogPlugin(loadCatalog),
      activitySearchPlugin({
        apiKey: env.OPENAI_API_KEY?.trim(), model: env.OPENAI_MODEL?.trim(),
        loadCourses: async () => (await loadCatalog()).courses,
      }),
    ],
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', join(root, '.local', '**')] } },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
    },
  }
})
