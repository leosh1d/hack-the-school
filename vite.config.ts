import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { activitySearchPlugin } from './server/activitySearch.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'OPENAI_')
  return {
    plugins: [react(), activitySearchPlugin({ apiKey: env.OPENAI_API_KEY?.trim(), model: env.OPENAI_MODEL?.trim() })],
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
    },
  }
})
