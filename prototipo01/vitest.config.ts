import path from 'node:path'
import { defineConfig } from 'vitest/config'

// Ponto de teste 1: interface pública do backend simulado, em ambiente node (sem DOM).
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
