import { expect, test, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

/** Profissional de Referência do CAPS AD Norte: Reunião presencial daqui a 4 dias às 09:00 (Antônio e Cícero). */
const HELENA = 'helena.vasconcelos@exemplo.org'
const REUNIAO_ANTONIO = '/agenda/reuniao-presencial-antonio'
/** Reunião presencial de hoje do CAPS Geral Norte (Carlos Gomes; Mateus e Lúcia). */
const REUNIAO_MATEUS = '/agenda/reuniao-presencial-mateus'

const daquiADias = (dias: number) =>
  new Date(Date.now() + dias * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

async function conferir(page: Page) {
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
}

async function sair(page: Page) {
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
}

test('Profissional de Referência reagenda, muda horário, altera composição, retira Casos e cancela Reunião agendada', async ({
  page,
}) => {
  await entrarComo(page, HELENA, REUNIAO_ANTONIO)
  await expect(page.getByRole('heading', { level: 1, name: 'Reunião de matriciamento' })).toBeVisible()
  const pauta = page.getByRole('region', { name: 'Pauta da Reunião' })
  await expect(pauta.getByRole('listitem')).toHaveCount(2)
  await conferir(page)

  // 1. Reagendar para daqui a 7 dias mantendo os horários dos Casos.
  await page.getByRole('button', { name: 'Reagendar' }).click()
  const dialogoReagendar = page.getByRole('dialog', { name: 'Reagendar reunião de matriciamento' })
  await expect(dialogoReagendar).toBeVisible()
  await conferir(page)
  const novaData = daquiADias(7)
  const [ano, mes, dia] = novaData.split('-')
  await dialogoReagendar.getByLabel('Nova data').fill(novaData)
  await dialogoReagendar.getByRole('button', { name: 'Salvar nova data' }).click()
  await expect(page.getByRole('status')).toContainText(`Reunião reagendada para ${dia}/${mes}/${ano}`)
  await expect(pauta.getByRole('listitem').first()).toContainText('09:00 às 10:00')
  await expect(pauta.getByRole('listitem').nth(1)).toContainText('10:00 às 10:45')
  await conferir(page)

  // 2. Mudar horário e duração de um Caso (recusa sobreposição e aceita horário livre).
  await pauta.getByRole('button', { name: /Alterar horário do Caso C\.B\.L\./ }).click()
  const dialogoHorario = page.getByRole('dialog', { name: 'Alterar horário do Caso' })
  await expect(dialogoHorario).toBeVisible()
  await dialogoHorario.getByLabel('Horário da discussão').fill('09:30')
  await dialogoHorario.getByRole('button', { name: 'Salvar horário' }).click()
  await expect(dialogoHorario.getByText(/sobrepõe ao de outro Caso/)).toBeVisible()
  await expect(dialogoHorario.getByLabel('Horário da discussão')).toBeFocused()
  await dialogoHorario.getByLabel('Horário da discussão').fill('10:30')
  await dialogoHorario.getByLabel('Duração (em minutos)').fill('30')
  await dialogoHorario.getByRole('button', { name: 'Salvar horário' }).click()
  await expect(page.getByRole('status')).toContainText('10:30 às 11:00 (30 minutos)')
  await expect(pauta.getByRole('listitem').nth(1)).toContainText('10:30 às 11:00 (30 minutos)')
  await conferir(page)

  // 3. Alterar a composição (retirar Gustavo Pires, mantendo Fernanda Dias).
  await page.getByRole('button', { name: 'Alterar composição' }).click()
  const dialogoComposicao = page.getByRole('dialog', { name: 'Alterar composição da Reunião' })
  await expect(dialogoComposicao).toBeVisible()
  await dialogoComposicao.getByRole('checkbox', { name: /Gustavo Pires/ }).click()
  await conferir(page)
  await dialogoComposicao.getByRole('button', { name: 'Salvar composição' }).click()
  await expect(page.getByRole('status')).toContainText('Composição da Reunião atualizada.')
  await expect(page.getByText('Gustavo Pires')).toHaveCount(0)
  await expect(page.getByText('Fernanda Dias')).toBeVisible()
  await conferir(page)

  // 4. Retirar um Caso (Cícero volta a Em análise; Reunião segue agendada com Antônio).
  await pauta.getByRole('button', { name: /Retirar da reunião o Caso C\.B\.L\./ }).click()
  const confirmarRetirar = page.getByRole('alertdialog', { name: 'Retirar o Caso da Reunião?' })
  await expect(confirmarRetirar).toBeVisible()
  await conferir(page)
  await confirmarRetirar.getByRole('button', { name: 'Retirar Caso' }).click()
  await expect(page.getByRole('status')).toContainText('retirado da Reunião e devolvido para Em análise')
  await expect(pauta.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('heading', { level: 2, name: 'Pauta da Reunião' })).toBeFocused()
  await conferir(page)

  // 5. Retirar o único Caso restante (cancela a Reunião com confirmação).
  await pauta.getByRole('button', { name: /Retirar da reunião o Caso A\./ }).click()
  const confirmarUltimo = page.getByRole('alertdialog', { name: 'Retirar o único Caso e cancelar a Reunião?' })
  await expect(confirmarUltimo).toBeVisible()
  await conferir(page)
  await confirmarUltimo.getByRole('button', { name: 'Retirar Caso e cancelar reunião' }).click()
  await expect(page.getByRole('status')).toContainText('Como era o único Caso, a Reunião foi cancelada.')
  await expect(page.getByText('Cancelada', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Reunião de matriciamento' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Reagendar' })).toHaveCount(0)
  await conferir(page)
  await sair(page)

  // 6. Cancelar uma Reunião agendada inteira (Carlos Gomes cancela a Reunião de hoje).
  await entrarComo(page, CONTAS.profissionalReferencia, REUNIAO_MATEUS)
  await page.getByRole('button', { name: 'Cancelar reunião' }).click()
  const confirmarCancelar = page.getByRole('alertdialog', { name: 'Cancelar reunião de matriciamento?' })
  await expect(confirmarCancelar).toBeVisible()
  await expect(confirmarCancelar).toContainText('todos os 2 Casos agendados voltarão para Em análise')
  await conferir(page)
  await confirmarCancelar.getByRole('button', { name: 'Cancelar reunião' }).click()
  await expect(page.getByRole('status')).toContainText('Reunião cancelada. Todos os Casos voltaram para Em análise.')
  await expect(page.getByText('Cancelada', { exact: true })).toBeVisible()
  await expect(page.getByText('Esta Reunião foi cancelada. Todos os Casos voltaram para Em análise.')).toBeVisible()
  await conferir(page)
})
