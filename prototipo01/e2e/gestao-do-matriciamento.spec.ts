import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

test('Profissional de Referência abre uma Solicitação recebida, que passa a Em análise, e a classifica', async ({ page }) => {
  await entrarComo(page, CONTAS.profissionalReferencia)
  await expect(page.getByRole('heading', { level: 1, name: 'Gestão do matriciamento – CAPS Geral Norte' })).toBeVisible()
  const abas = page.getByRole('navigation', { name: 'Abas da Gestão do matriciamento' })
  await expect(abas.getByRole('link', { name: 'Solicitações recebidas 3 Casos' })).toHaveAttribute('aria-current', 'page')
  await expect(abas.getByRole('link', { name: 'Em análise 4 Casos' })).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // A lista mostra a UBS de origem, o Usuário por iniciais e idade e a classificação com nome.
  const lista = page.getByRole('region', { name: /Solicitações recebidas/ })
  const raimunda = lista.getByRole('link', { name: /UBS Santa Esperança/ })
  await expect(raimunda).toContainText(/Usuário\(a\): R\.C\.B\. \(\d+ anos\)/)
  await expect(raimunda).toContainText('Risco alto (UBS)')

  // O filtro procura pela UBS.
  await lista.getByRole('button', { name: 'Filtrar' }).click()
  await lista.getByLabel('UBS, iniciais ou protocolo').fill('santa esperança')
  await expect(lista.getByRole('heading', { name: 'Solicitações recebidas (1 de 3)' })).toBeVisible()
  await raimunda.click()

  // A primeira abertura leva o Caso a Em análise, e a lista acompanha.
  const caso = page.getByRole('region', { name: 'Solicitação de apoio matricial' })
  await expect(caso.getByText('Caso aberto pela Equipe: agora está Em análise.')).toBeVisible()
  await expect(caso).toContainText(/Protocolo: MAT-\d{4}-0157/)
  await expect(caso).toContainText('Aberta pela Equipe em')
  await expect(abas.getByRole('link', { name: 'Em análise 5 Casos' })).toHaveAttribute('aria-current', 'page')
  await expect(abas.getByRole('link', { name: 'Solicitações recebidas 2 Casos' })).toBeVisible()
  const selecionado = page.locator('a[aria-current="true"]')
  await expect(selecionado).toContainText(/R\.C\.B\./)

  // A Solicitação em abas, com a síntese e a participação ao lado do resumo.
  await expect(caso.getByRole('tabpanel')).toContainText('Síntese da equipe da UBS')
  await expect(caso.getByRole('tabpanel')).toContainText('Participação no matriciamento')
  await caso.getByRole('tab', { name: 'História e intervenções' }).click()
  await expect(caso.getByRole('tabpanel')).toContainText('Morte do marido, há cerca de 10 meses.')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // Classificação da Equipe: a lista passa a mostrá-la, e o risco da UBS continua o mesmo.
  await caso.getByRole('radio', { name: 'Média' }).click()
  await expect(caso.getByText('Classificação da Equipe registrada: Média.')).toBeVisible()
  await expect(selecionado).toContainText('Média (Equipe)')
  await expect(caso.getByRole('definition').filter({ hasText: /^Alto$/ })).toBeVisible()

  // O bloco se chama "Ações"; agendar, pedir informações e devolver chegam nos próximos tickets.
  const acoes = caso.getByRole('region', { name: 'Ações' })
  await expect(acoes.getByRole('button', { name: 'Agendar reunião de matriciamento' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Encaminhamentos' })).toHaveCount(0)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // A UBS vê que a Equipe começou.
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes')
  await expect(page.getByRole('row').filter({ hasText: /MAT-\d{4}-0157/ })).toContainText('Em análise')
})

test('para a Matriciadora, agendar e devolver aparecem indisponíveis, com a explicação', async ({ page }) => {
  await entrarComo(page, CONTAS.matriciador, '/equipe/casos/caso-em-analise-jose?aba=EM_ANALISE')

  const acoes = page.getByRole('region', { name: 'Ações' })
  await expect(acoes.getByRole('button', { name: 'Agendar reunião de matriciamento' })).toHaveAttribute('aria-disabled', 'true')
  await expect(acoes.getByRole('button', { name: 'Agendar reunião de matriciamento' })).toHaveAccessibleDescription(
    'Agendar a Reunião de matriciamento cabe ao Profissional de Referência.',
  )
  await expect(acoes.getByRole('button', { name: 'Devolver à UBS (com orientações)' })).toHaveAccessibleDescription(
    'Devolver à UBS cabe ao Profissional de Referência.',
  )
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})
