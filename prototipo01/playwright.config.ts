import { defineConfig, devices } from '@playwright/test'

// Ponto de teste 2: UI publicada. Roda contra o build (`dist/`) servido pelo `vite preview`.
// `PORTA_E2E` troca a porta, para rodar em vários worktrees ao mesmo tempo sem reusar o servidor de outro.
const porta = process.env.PORTA_E2E ?? '4173'
export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${porta}/`, trace: 'on-first-retry' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // 360 px (RNF01). Também cobre o zoom de 200% num monitor de 720 px de largura.
    { name: 'celular-360', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 800 } } },
  ],
  webServer: {
    command: `npm run preview -- --port ${porta} --strictPort`,
    url: `http://localhost:${porta}/`,
    reuseExistingServer: !process.env.CI,
  },
})
