import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url))

const spel: Record<string, string> = { spel: page('./spel/index.html') }

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: './',
  server: { fs: { allow: ['..'] } },
  worker: { format: 'es' as const },
  build: {
    target: 'safari17',
    ...(mode === 'ipad' ? { outDir: '../ipad/Web', emptyOutDir: true } : {}),
    rolldownOptions: {
      input: mode === 'ipad' ? spel : { main: page('./index.html'), ...spel },
    },
  },
}))
