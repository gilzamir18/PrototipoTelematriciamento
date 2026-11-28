import { expect, type Page } from '@playwright/test'

/** Senha de todas as Contas de demonstração. */
export const SENHA_DEMO = 'demo123'

/**
 * Contas de demonstração usadas nos testes (ver `src/servico/contas/dados-demo.ts`).
 * Região Norte: UBS Santa Esperança (eSF Ipê) e CAPS Geral Norte.
 */
export const CONTAS = {
  profissionalUbs: 'juliana.souza@exemplo.org',
  profissionalReferencia: 'carlos.gomes@exemplo.org',
  matriciador: 'ana.lima@exemplo.org',
  coordenador: 'paulo.mendes@exemplo.org',
  administrador: 'marta.ribeiro@exemplo.org',
} as const

/**
 * Entra pelo formulário e espera a tela inicial do Perfil.
 * Passe `destino` para abrir direto uma tela (o login volta ao endereço pedido).
 */
export async function entrarComo(page: Page, email: string, destino = '/') {
  await page.goto(`/#${destino}`)
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(SENHA_DEMO)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Entrar' })).toHaveCount(0)
}

/** Devolve o menu principal, abrindo a barra lateral no celular. */
export async function abrirMenu(page: Page) {
  const menu = page.getByRole('navigation', { name: 'Menu principal' })
  if (!(await menu.isVisible())) await page.getByRole('button', { name: 'Abrir menu' }).click()
  await expect(menu).toBeVisible()
  return menu
}
