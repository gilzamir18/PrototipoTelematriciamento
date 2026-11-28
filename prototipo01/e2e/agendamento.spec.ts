import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

/** Fábio Nogueira: UBS Centro, eSF Buriti, que enviou o Caso do José (`caso-em-analise-jose`). */
const FABIO = 'fabio.nogueira@exemplo.org'

/** Daqui a 3 dias, `AAAA-MM-DD`: sempre no futuro, em qualquer fuso. */
function daquiATresDias() {
  const data = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`
}

test('Profissional de Referência agenda uma nova Reunião, e a UBS vê o agendamento', async ({ page }) => {
  await entrarComo(page, CONTAS.profissionalReferencia, '/equipe/casos/caso-em-analise-jose?aba=EM_ANALISE')
  const caso = page.getByRole('region', { name: 'Solicitação de apoio matricial' })
  await caso.getByRole('region', { name: 'Ações' }).getByRole('button', { name: 'Agendar reunião de matriciamento' }).click()

  const modal = page.getByRole('dialog', { name: 'Agendar reunião de matriciamento' })
  await expect(modal.getByRole('definition').filter({ hasText: 'UBS Centro' })).toBeVisible()
  await expect(modal).toContainText(/MAT-\d{4}-0146/)
  await esperarSemViolacoesGraves(page)

  // Sem preencher, o serviço diz o que falta, e o foco vai para o primeiro campo com problema.
  await modal.getByRole('button', { name: 'Confirmar agendamento' }).click()
  await expect(modal.getByRole('alert')).toContainText('Informe uma data válida.')
  await expect(modal.getByRole('textbox', { name: 'Data', exact: true })).toBeFocused()
  await expect(modal.getByText('Selecione pelo menos um Matriciador da Equipe.').first()).toBeVisible()

  await modal.getByRole('radio', { name: 'Presencial' }).click()
  await modal.getByLabel('Local do encontro').fill('Sala de reuniões da UBS Centro')
  await modal.getByRole('textbox', { name: 'Data', exact: true }).fill(daquiATresDias())
  await modal.getByLabel('Início da reunião').fill('14:00')
  await modal.getByRole('checkbox', { name: 'Psiquiatra – Ana Lima' }).click()
  await modal.getByLabel('Horário da discussão').fill('14:30')
  await expect(modal.getByLabel('Duração (minutos)')).toHaveValue('60')
  await modal.getByRole('checkbox', { name: 'Família/responsável' }).click()
  await modal.getByLabel('Objetivos do encontro').fill('Definir a conduta e articular o cuidado com a RAPS.')
  await esperarSemViolacoesGraves(page)
  await modal.getByRole('button', { name: 'Confirmar agendamento' }).click()

  const agendada = page.getByRole('dialog', { name: 'Reunião de matriciamento agendada' })
  await expect(agendada).toContainText('14:30 às 15:30 (60 minutos)')
  await expect(agendada).toContainText('fim previsto: 15:30')
  await esperarSemViolacoesGraves(page)
  await agendada.getByRole('button', { name: 'Fechar', exact: true }).first().click()

  // O Caso passa a "Em agendamento" e mostra a Reunião.
  await expect(caso.getByText('O Caso agora está Em agendamento.')).toBeVisible()
  await expect(caso).toBeFocused()
  const abas = page.getByRole('navigation', { name: 'Abas da Gestão do matriciamento' })
  await expect(abas.getByRole('link', { name: /^Em agendamento/ })).toHaveAttribute('aria-current', 'page')
  await expect(caso.getByRole('region', { name: 'Reunião de matriciamento agendada' })).toContainText('Sala de reuniões da UBS Centro')
  await expect(caso.getByRole('region', { name: 'Ações' }).getByRole('button', { name: 'Agendar reunião de matriciamento' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // A Agenda da Equipe mostra a Reunião.
  await (await abrirMenu(page)).getByRole('link', { name: 'Agenda' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible()
  const reuniao = page.getByRole('article').filter({ hasText: 'Sala de reuniões da UBS Centro' })
  await expect(reuniao).toContainText('14:30 às 15:30')
  await expect(reuniao).toContainText('Ana Lima (Psiquiatra)')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // A UBS vê a faixa na tela inicial e os detalhes do agendamento.
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
  await entrarComo(page, FABIO)
  // A UBS Centro também tem o Caso do Cícero na Reunião do CAPS AD Norte (dados de demonstração).
  const faixa = page.getByRole('region', { name: 'Telematriciamento agendado pelo CAPS!' }).filter({ hasText: 'CAPS Geral Norte' })
  await expect(faixa).toContainText('O CAPS Geral Norte agendou um encontro de matriciamento para o caso “J.R.O.')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
  await faixa.getByRole('button', { name: 'Ver detalhes do agendamento' }).click()

  const detalhes = page.getByRole('dialog', { name: 'Detalhes do agendamento de matriciamento' })
  await expect(detalhes).toContainText('14:30 às 15:30 (60 minutos)')
  await expect(detalhes.getByRole('region', { name: 'Equipe de matriciamento (CAPS Geral Norte)' })).toContainText('Ana Lima')
  await expect(detalhes.getByRole('region', { name: 'Equipe de matriciamento (CAPS Geral Norte)' })).toContainText('Carlos Gomes')
  await expect(detalhes.getByRole('region', { name: 'Participantes da UBS' })).toContainText('Fábio Nogueira')
  await expect(detalhes.getByRole('region', { name: 'Participantes da UBS' })).toContainText('Família ou responsável')
  await esperarSemViolacoesGraves(page)
  await detalhes.getByRole('button', { name: 'Voltar' }).click()

  // A faixa pode ser fechada; "Consultar Agenda" leva à Agenda da UBS.
  await faixa.getByRole('button', { name: /Fechar o aviso do telematriciamento/ }).click()
  await expect(faixa).toHaveCount(0)
  await page.getByRole('navigation', { name: 'Atalhos' }).getByRole('link', { name: 'Consultar Agenda' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Agenda' })).toBeVisible()
  await expect(page.getByRole('article').filter({ hasText: 'Sala de reuniões da UBS Centro' })).toContainText('Caso da sua UBS')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})

test('a UBS Santa Esperança vê a Reunião presencial agendada dos dados de demonstração', async ({ page }) => {
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes/caso-reuniao-antonio/caso')

  const agendamento = page.getByRole('region', { name: 'Reunião de matriciamento agendada' })
  await expect(agendamento).toContainText('Sala de reuniões da UBS Santa Esperança')
  await agendamento.getByRole('button', { name: 'Ver detalhes do agendamento' }).click()
  const detalhes = page.getByRole('dialog', { name: 'Detalhes do agendamento de matriciamento' })
  await expect(detalhes.getByRole('region', { name: 'Equipe de matriciamento (CAPS AD Norte)' })).toContainText('Helena Vasconcelos')
  await expect(detalhes.getByRole('region', { name: 'Participantes da UBS' })).toContainText('Renato Farias')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})
