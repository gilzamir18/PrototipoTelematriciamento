import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

/** Profissional de Referência do CAPS AD Norte, com a Reunião presencial dos dados de demonstração. */
const HELENA = 'helena.vasconcelos@exemplo.org'
/** UBS Centro, eSF Buriti: enviou o Caso da Irene (`caso-em-analise-irene`). */
const FABIO = 'fabio.nogueira@exemplo.org'

test('Profissional de Referência inclui um Caso numa Reunião agendada, e cada UBS vê só o seu Caso', async ({ page }) => {
  await entrarComo(page, HELENA, '/equipe/casos/caso-em-analise-irene?aba=EM_ANALISE')
  const caso = page.getByRole('region', { name: 'Solicitação de apoio matricial' })
  await caso.getByRole('region', { name: 'Ações' }).getByRole('button', { name: 'Agendar reunião de matriciamento' }).click()

  const modal = page.getByRole('dialog', { name: 'Agendar reunião de matriciamento' })
  await modal.getByRole('radio', { name: 'Incluir em reunião agendada' }).click()
  const reuniao = modal.getByRole('radio', { name: /das 09:00 às 10:45/ })
  await expect(reuniao).toBeChecked()
  await expect(modal.getByText('Horários ocupados: 09:00 às 10:00; 10:00 às 10:45.')).toBeVisible()
  await expect(modal.getByRole('group', { name: /Composição da equipe matriciadora/ })).toHaveCount(0)
  await expect(modal.getByLabel('Horário da discussão')).toHaveValue('10:45')
  await esperarSemViolacoesGraves(page)

  // Um horário que cruza o de outro Caso da Reunião é recusado, e o foco vai para ele.
  await modal.getByLabel('Horário da discussão').fill('10:30')
  await modal.getByLabel('Objetivos do encontro').fill('Pactuar o cuidado da gestante entre a eSF e o CAPS AD.')
  await modal.getByRole('button', { name: 'Incluir na reunião' }).click()
  await expect(modal.getByRole('alert')).toContainText('O horário se sobrepõe ao de outro Caso desta Reunião (das 10:00 às 10:45).')
  await expect(modal.getByLabel('Horário da discussão')).toBeFocused()

  await modal.getByLabel('Horário da discussão').fill('10:45')
  await esperarSemViolacoesGraves(page)
  await modal.getByRole('button', { name: 'Incluir na reunião' }).click()

  const incluido = page.getByRole('dialog', { name: 'Caso incluído na reunião de matriciamento' })
  await expect(incluido).toContainText('10:45 às 11:45 (60 minutos)')
  await expect(incluido).toContainText('fim previsto: 11:45')
  await esperarSemViolacoesGraves(page)
  await incluido.getByRole('button', { name: 'Fechar', exact: true }).first().click()

  await expect(caso.getByText('O Caso agora está Em agendamento.')).toBeVisible()
  await expect(caso.getByRole('region', { name: 'Reunião de matriciamento agendada' })).toContainText('Sala de reuniões da UBS Santa Esperança')

  // A Agenda da Equipe mostra os três Casos e o fim previsto pelo último.
  await (await abrirMenu(page)).getByRole('link', { name: 'Agenda' }).click()
  const daEquipe = page.getByRole('article').filter({ hasText: 'Sala de reuniões da UBS Santa Esperança' })
  await expect(daEquipe.getByRole('heading', { level: 2 })).toContainText('09:00 às 11:45')
  await expect(daEquipe.getByRole('listitem')).toHaveCount(3)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // A UBS Centro vê só os seus Casos, sem o fim previsto nem o Caso da outra UBS.
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
  await entrarComo(page, FABIO, '/agenda')
  const daUbsCentro = page.getByRole('article').filter({ hasText: 'Sala de reuniões da UBS Santa Esperança' })
  await expect(daUbsCentro.getByRole('heading', { level: 2 })).not.toContainText('11:45')
  await expect(daUbsCentro).toContainText('Casos da sua UBS')
  await expect(daUbsCentro).toContainText('10:45 às 11:45')
  await expect(daUbsCentro).not.toContainText('UBS Santa Esperança ·')
  await expect(daUbsCentro).not.toContainText('09:00 às 10:00')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // A UBS Santa Esperança continua vendo só o Caso do Antônio.
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
  await entrarComo(page, CONTAS.profissionalUbs, '/agenda')
  const daSantaEsperanca = page.getByRole('article').filter({ hasText: 'Sala de reuniões da UBS Santa Esperança' })
  await expect(daSantaEsperanca.getByRole('listitem')).toHaveCount(1)
  await expect(daSantaEsperanca).toContainText('09:00 às 10:00')
  await expect(daSantaEsperanca).not.toContainText('UBS Centro')
})
