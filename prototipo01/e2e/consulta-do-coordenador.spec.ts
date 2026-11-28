import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

test('Coordenador da RAPS filtra os Casos da rede e abre um da Região Sul só para leitura', async ({ page }) => {
  await entrarComo(page, CONTAS.coordenador)
  const menu = await abrirMenu(page)
  await menu.getByRole('link', { name: 'Casos' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Casos da rede' })).toBeVisible()
  const tabela = page.getByRole('region', { name: 'Tabela dos Casos da rede' })
  await expect(tabela.getByRole('row').filter({ hasText: 'Região Norte' }).first()).toBeVisible()
  await expect(tabela.getByRole('row').filter({ hasText: 'Região Sul' }).first()).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // Região, Equipe de matriciamento e estado, combinados.
  await page.getByLabel('Região').selectOption({ label: 'Região Sul' })
  await expect(page.getByRole('heading', { name: '4 Casos com este filtro' })).toBeVisible()
  await expect(page.getByLabel('UBS')).not.toContainText('UBS Santa Esperança')
  await page.getByLabel('Equipe de matriciamento').selectOption({ label: 'CAPS Geral Sul' })
  await page.getByLabel('Estado').selectOption({ label: 'Em análise' })
  await expect(page.getByRole('heading', { name: '1 Caso com este filtro' })).toBeVisible()
  const linha = tabela.getByRole('row').filter({ hasText: /MAT-\d{4}-0143/ })
  await expect(linha).toContainText('UBS Terrenos Novos')
  await expect(linha).toContainText('H.M.F. (62 anos)')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // O Caso abre nas abas da tela do Caso, sem nenhuma ação de alteração.
  await linha.getByRole('link', { name: /Abrir o Caso MAT-\d{4}-0143/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Solicitação de apoio matricial' })).toBeVisible()
  const caso = page.getByRole('region', { name: 'Solicitação de apoio matricial' })
  await expect(caso).toContainText(/Protocolo: MAT-\d{4}-0143/)
  await expect(caso).toContainText('Região Sul')
  await expect(caso).toContainText('Consulta da Coordenação da RAPS: só para leitura.')
  await caso.getByRole('tab', { name: 'História e intervenções' }).click()
  await expect(caso.getByRole('tabpanel')).toContainText('Morte da esposa após longa doença.')
  const principal = page.getByRole('main')
  await expect(principal.getByRole('tablist', { name: 'Partes da Solicitação' })).toBeVisible()
  await expect(principal.getByRole('button')).toHaveCount(0)
  await expect(principal.getByRole('radio')).toHaveCount(0)
  await expect(principal.getByRole('textbox')).toHaveCount(0)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // O "Voltar" mantém os filtros.
  await page.getByRole('link', { name: 'Voltar para Casos' }).click()
  await expect(page.getByRole('heading', { name: '1 Caso com este filtro' })).toBeVisible()
  await expect(page.getByLabel('Região')).toHaveValue('regiao-sul')
})

test('Coordenador da RAPS lê os Pedidos de informações do Caso, sem poder responder', async ({ page }) => {
  await entrarComo(page, CONTAS.coordenador, '/coordenacao/casos/caso-aguardando-francisca')

  const pedidos = page.getByRole('region', { name: 'Pedidos de informações' })
  await expect(pedidos).toContainText('Pergunta da Equipe')
  await expect(pedidos).toContainText('A UBS ainda não respondeu.')
  await expect(pedidos.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('button')).toHaveCount(0)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})
