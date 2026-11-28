import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

test('o Administrador do sistema cadastra, altera e inativa uma Região e um CAPS dela', async ({ page }) => {
  await entrarComo(page, CONTAS.administrador)

  // Regiões: a dos dados de demonstração já aparece inativada (RN13).
  await (await abrirMenu(page)).getByRole('link', { name: 'Regiões' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Regiões' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Região Oeste' })).toContainText('Inativa')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // Cadastrar Região, primeiro sem nome (RNF04).
  await page.getByRole('button', { name: 'Cadastrar Região' }).click()
  const formularioRegiao = page.getByRole('dialog', { name: 'Cadastrar Região' })
  await formularioRegiao.getByRole('button', { name: 'Salvar' }).click()
  await expect(formularioRegiao.getByRole('alert')).toContainText('Confira o campo Nome.')
  await expect(formularioRegiao.getByLabel('Nome')).toHaveAccessibleDescription('Informe o nome da Região.')
  await expect(formularioRegiao.getByLabel('Nome')).toBeFocused()
  await esperarSemViolacoesGraves(page)
  await formularioRegiao.getByLabel('Nome').fill('Região Leste')
  await formularioRegiao.getByRole('button', { name: 'Salvar' }).click()
  await expect(formularioRegiao).toBeHidden()
  await expect(page.getByRole('status')).toHaveText('Região cadastrada: Região Leste.')
  const leste = page.getByRole('listitem').filter({ hasText: 'Região Leste' })
  await expect(leste).toContainText('Ativa')

  // Cadastrar um CAPS na Região nova.
  await (await abrirMenu(page)).getByRole('link', { name: 'Unidades de Saúde' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Unidades de Saúde' })).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
  await page.getByRole('button', { name: 'Cadastrar Unidade de Saúde' }).click()
  const formularioUnidade = page.getByRole('dialog', { name: 'Cadastrar Unidade de Saúde' })
  await formularioUnidade.getByLabel('Nome').fill('CAPS AD Leste')
  await formularioUnidade.getByRole('radio', { name: 'CAPS', exact: true }).check()
  await formularioUnidade.getByRole('button', { name: 'Salvar' }).click()
  await expect(formularioUnidade.getByRole('alert')).toContainText('Confira os campos Tipo de CAPS e Região.')
  await esperarSemViolacoesGraves(page)
  await formularioUnidade.getByRole('radio', { name: 'CAPS AD' }).check()
  await formularioUnidade.getByLabel('Região').selectOption({ label: 'Região Leste' })
  await formularioUnidade.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('status')).toHaveText('Unidade de Saúde cadastrada: CAPS AD Leste.')
  const secaoLeste = page.getByRole('region', { name: 'Região Leste' })
  await expect(secaoLeste.getByRole('listitem')).toContainText('CAPS AD Leste')

  // Alterar o nome.
  await secaoLeste.getByRole('button', { name: 'Alterar CAPS AD Leste' }).click()
  const alteracao = page.getByRole('dialog', { name: 'Alterar Unidade de Saúde' })
  await expect(alteracao.getByRole('radio', { name: 'CAPS', exact: true })).toBeDisabled()
  await alteracao.getByLabel('Nome').fill('CAPS AD Leste II')
  await alteracao.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('status')).toHaveText('Unidade de Saúde alterada: CAPS AD Leste II.')

  // Inativar, com confirmação.
  await secaoLeste.getByRole('button', { name: 'Inativar CAPS AD Leste II' }).click()
  const confirmacao = page.getByRole('alertdialog', { name: 'Inativar CAPS AD Leste II?' })
  await esperarSemViolacoesGraves(page)
  await confirmacao.getByRole('button', { name: 'Inativar' }).click()
  await expect(page.getByRole('status')).toHaveText('Unidade de Saúde inativada: CAPS AD Leste II.')
  await expect(secaoLeste.getByRole('listitem')).toContainText('Inativa')
  await expect(secaoLeste.getByRole('button', { name: 'Alterar CAPS AD Leste II' })).toBeFocused()

  // Sem Unidades de Saúde ativas, a Região pode ser inativada.
  await (await abrirMenu(page)).getByRole('link', { name: 'Regiões' }).click()
  await leste.getByRole('button', { name: 'Inativar Região Leste' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Inativar' }).click()
  await expect(page.getByRole('status')).toHaveText('Região inativada: Região Leste.')
  await expect(leste).toContainText('Inativa')
  await expect(leste.getByRole('button', { name: 'Inativar Região Leste' })).toHaveCount(0)
})

test('Região com Unidades de Saúde ativas não é inativada, e a mensagem diz o que fazer', async ({ page }) => {
  await entrarComo(page, CONTAS.administrador, '/administracao/regioes')

  await page.getByRole('button', { name: 'Inativar Região Norte' }).click()
  const confirmacao = page.getByRole('alertdialog', { name: 'Inativar Região Norte?' })
  await confirmacao.getByRole('button', { name: 'Inativar' }).click()

  await expect(confirmacao.getByRole('alert')).toContainText('Região Norte ainda tem 6 Unidades de Saúde ativas.')
  await esperarSemViolacoesGraves(page)
})

test('outro Perfil não abre os cadastros da rede', async ({ page }) => {
  await entrarComo(page, CONTAS.coordenador, '/administracao/unidades-de-saude')

  await expect(page.getByRole('heading', { level: 1, name: 'Sem permissão' })).toBeVisible()
})
