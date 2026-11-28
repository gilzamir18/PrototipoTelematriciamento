import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

test('Profissional da UBS envia a Solicitação, troca a Equipe no modal e recebe o protocolo', async ({ page }) => {
  // Rascunho de demonstração com as etapas 1 a 5 completas e a 6 sem a confirmação.
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes/caso-rascunho-maria')
  await page.goto('/#/solicitacoes/caso-rascunho-maria?etapa=6')
  await expect(page.getByText('Etapa 6 de 6')).toBeVisible()

  // Sem a confirmação: o modal abre, mas o Envio é recusado com a lista do que falta.
  await page.getByRole('button', { name: 'Enviar solicitação' }).click()
  const modal = page.getByRole('dialog', { name: 'Enviar solicitação' })
  await expect(modal.getByText('Selecione a equipe matriciadora que receberá esta solicitação de apoio:')).toBeVisible()
  await expect(modal.getByRole('radio', { name: 'CAPS AD Norte' })).toBeChecked()
  await expect(modal.getByRole('radio', { name: 'CAPS i Norte' })).not.toBeChecked()
  await expect(modal.getByText('Apoio matricial em saúde mental para crianças e adolescentes.')).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
  await modal.getByRole('button', { name: 'Confirmar envio' }).click()
  const recusa = modal.getByRole('alert')
  await expect(recusa).toContainText('A Solicitação não foi enviada. Para enviar, complete:')
  await expect(recusa).toContainText(
    'Etapa 6 (Participação e envio): Confirme que as informações são verdadeiras e autorize o compartilhamento.',
  )
  await esperarSemViolacoesGraves(page)
  await modal.getByRole('button', { name: 'Cancelar' }).click()
  await expect(modal).toBeHidden()

  // Com a confirmação, troca a Equipe no modal e envia.
  await page.getByRole('checkbox', { name: /Confirmo que as informações registradas são verdadeiras/ }).check()
  await page.getByRole('button', { name: 'Enviar solicitação' }).click()
  await modal.getByRole('radio', { name: 'CAPS Geral Norte' }).check()
  await modal.getByRole('button', { name: 'Confirmar envio' }).click()

  // Resumo só para leitura, com o protocolo; a etapa 1 passou a apontar a Equipe escolhida no modal.
  await expect(page.getByRole('heading', { level: 1, name: 'Resumo da solicitação' })).toBeVisible()
  await expect(page.getByText(/Solicitação enviada ao CAPS Geral Norte com o protocolo MAT-\d{4}-0158\./)).toBeVisible()
  await expect(page.getByRole('region', { name: '1. Identificação e solicitação' })).toContainText('CAPS Geral Norte')
  await expect(page.getByRole('link', { name: /Editar a etapa/ })).toHaveCount(0)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // O assistente não reabre a Solicitação enviada.
  await page.goto('/#/solicitacoes/caso-rascunho-maria?etapa=2')
  await expect(page.getByRole('heading', { level: 1, name: 'Resumo da solicitação' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Salvar rascunho' })).toHaveCount(0)

  // Na lista da UBS, a Solicitação sai dos rascunhos e aparece entre as enviadas.
  const menu = await abrirMenu(page)
  await menu.getByRole('link', { name: 'Solicitações' }).click()
  await expect(
    page.getByRole('region', { name: 'Rascunhos da UBS' }).getByText('Maria da Silva Santos (US-000101)'),
  ).toHaveCount(0)
  const enviada = page
    .getByRole('region', { name: 'Solicitações enviadas' })
    .getByRole('listitem')
    .filter({ hasText: 'Maria da Silva Santos (US-000101)' })
  await expect(enviada).toContainText(/MAT-\d{4}-0158/)
  await expect(enviada).toContainText('Enviada')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})
