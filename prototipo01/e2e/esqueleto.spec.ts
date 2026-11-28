import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'

test('a página publicada mostra o layout comum e passa no axe', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByText('Protótipo — todos os dados são fictícios')).toBeVisible()
  await expect(page.getByText('Telematriciamento', { exact: true }).filter({ visible: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: /notificações/i })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})

test('a barra lateral abre e leva ao Início', async ({ page }) => {
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'Menu principal' })
  if (!(await menu.isVisible())) {
    await page.getByRole('button', { name: 'Abrir menu' }).click()
  }
  await expect(menu.getByRole('link', { name: 'Início' })).toHaveAttribute('aria-current', 'page')
  await esperarSemViolacoesGraves(page)
})

test('o sino avisa que ainda não há notificações', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /notificações/i }).click()
  await expect(page.getByText('Nenhuma notificação por enquanto.')).toBeVisible()
  await esperarSemViolacoesGraves(page)
})

test('o lado da Equipe também tem o layout comum e passa no axe', async ({ page }) => {
  await page.goto('/#/equipe')
  await expect(page.getByText('Protótipo — todos os dados são fictícios')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})
