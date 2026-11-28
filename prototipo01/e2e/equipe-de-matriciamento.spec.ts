import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

/** Profissional de Referência do CAPS i Vila Nova, que ainda não tem Equipe (dados de demonstração). */
const REFERENCIA_SEM_EQUIPE = 'sofia.andrade@exemplo.org'

test('Profissional de Referência cria a Equipe, adiciona um Matriciador e o remove', async ({ page }) => {
  await entrarComo(page, REFERENCIA_SEM_EQUIPE)
  await (await abrirMenu(page)).getByRole('link', { name: 'Equipe de matriciamento' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Equipe de matriciamento' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'O CAPS i Vila Nova ainda não tem Equipe de matriciamento' })).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await page.getByRole('button', { name: 'Criar Equipe de matriciamento' }).click()

  await expect(page.getByRole('status')).toContainText('Equipe de matriciamento do CAPS i Vila Nova criada')
  await expect(page.getByRole('heading', { name: 'Matriciadores (0)' })).toBeVisible()

  const formulario = page.getByRole('form', { name: 'Adicionar Matriciador' })
  await formulario.getByRole('button', { name: 'Criar Conta e adicionar à Equipe' }).click()
  await expect(formulario.getByText('Informe o nome.')).toBeVisible()
  await esperarSemViolacoesGraves(page)

  await formulario.getByLabel('Nome').fill('Bruna Tavares')
  await formulario.getByLabel('E-mail').fill('bruna.tavares@exemplo.org')
  await formulario.getByLabel('Categoria profissional').click()
  await page.getByRole('option', { name: 'Assistente social' }).click()
  await formulario.getByRole('button', { name: 'Criar Conta e adicionar à Equipe' }).click()

  await expect(page.getByRole('status')).toContainText('Conta de Bruna Tavares criada e adicionada à Equipe')
  const matriciadores = page.getByRole('region', { name: 'Matriciadores (1)' })
  await expect(matriciadores.getByRole('listitem')).toContainText(['Bruna TavaresAssistente social'])
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  await page.getByRole('button', { name: 'Remover Bruna Tavares da Equipe' }).click()
  const confirmacao = page.getByRole('alertdialog', { name: 'Remover Bruna Tavares da Equipe?' })
  await expect(confirmacao).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await confirmacao.getByRole('button', { name: 'Remover da Equipe' }).click()

  await expect(page.getByRole('status')).toContainText('Bruna Tavares foi removido(a) da Equipe')
  await expect(page.getByRole('heading', { name: 'Matriciadores (0)' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Removidos da Equipe' })).toContainText('Bruna Tavares')
})

test('Matriciador consulta a composição da Equipe, com a categoria de cada pessoa', async ({ page }) => {
  await entrarComo(page, CONTAS.matriciador)
  await (await abrirMenu(page)).getByRole('link', { name: 'Equipe de matriciamento' }).click()

  await expect(page.getByRole('region', { name: 'Profissional de Referência' })).toContainText('Carlos GomesPsicóloga(o)')
  const matriciadores = page.getByRole('region', { name: 'Matriciadores (2)' })
  await expect(matriciadores.getByRole('listitem')).toContainText(['Ana LimaPsiquiatra', 'Tiago RochaPsicóloga(o)'])
  await expect(page.getByRole('button', { name: /Remover/ })).toHaveCount(0)
  await expect(page.getByRole('form', { name: 'Adicionar Matriciador' })).toHaveCount(0)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})
