import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo, SENHA_DEMO } from './sessao'

test('Administrador cadastra uma Conta de Profissional da UBS, que já consegue entrar', async ({ page }) => {
  await entrarComo(page, CONTAS.administrador)
  const menu = await abrirMenu(page)
  await menu.getByRole('link', { name: 'Contas' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Contas' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Coordenador da RAPS \(\d+\)/ })).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  await page.getByRole('button', { name: 'Nova Conta' }).click()
  const dialogo = page.getByRole('dialog', { name: 'Nova Conta' })
  await dialogo.getByLabel('Perfil').selectOption({ label: 'Profissional da UBS' })
  await dialogo.getByRole('button', { name: 'Cadastrar Conta' }).click()
  await expect(dialogo.getByRole('alert')).toContainText('Confira os campos destacados: Nome, E-mail, Categoria profissional, UBS, eSF.')
  await expect(dialogo.getByLabel('Nome')).toHaveAttribute('aria-invalid', 'true')
  await esperarSemViolacoesGraves(page)

  await dialogo.getByLabel('Nome').fill('Clara Nunes')
  await dialogo.getByLabel('E-mail').fill('juliana.souza@exemplo.org')
  await dialogo.getByLabel('Categoria profissional').selectOption('Enfermeira(o)')
  await dialogo.getByLabel('UBS', { exact: true }).selectOption({ label: 'UBS Centro' })
  await dialogo.getByLabel('Equipe de Saúde da Família (eSF)').selectOption({ label: 'eSF Buriti' })
  await dialogo.getByRole('button', { name: 'Cadastrar Conta' }).click()
  await expect(dialogo.getByText('Já existe uma Conta com este e-mail.')).toBeVisible()

  await dialogo.getByLabel('E-mail').fill('clara.nunes@exemplo.org')
  await dialogo.getByRole('button', { name: 'Cadastrar Conta' }).click()

  await expect(dialogo).toBeHidden()
  await expect(page.getByRole('status')).toContainText('Conta de Clara Nunes cadastrada.')
  await expect(page.getByRole('listitem').filter({ hasText: 'Clara Nunes' })).toContainText('Enfermeira(o) · UBS Centro · eSF Buriti')
  await esperarSemViolacoesGraves(page)

  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
  await entrarComo(page, 'clara.nunes@exemplo.org')
  await expect(page.getByRole('heading', { level: 1, name: 'Olá, Equipe da UBS!' })).toBeVisible()
  await expect(page.getByRole('banner')).toContainText('Enfermeira(o) · UBS Centro')
})

test('Coordenador da RAPS altera e inativa um Profissional de Referência, que não entra mais', async ({ page }) => {
  await entrarComo(page, CONTAS.coordenador, '/contas')
  await expect(page.getByRole('heading', { level: 1, name: 'Contas' })).toBeVisible()

  await page.getByRole('button', { name: 'Alterar a Conta de Carlos Gomes' }).click()
  const alterar = page.getByRole('dialog', { name: 'Alterar a Conta de Carlos Gomes' })
  await alterar.getByLabel('Categoria profissional').selectOption('Psiquiatra')
  await alterar.getByLabel('CAPS').selectOption({ label: 'CAPS AD Norte' })
  await esperarSemViolacoesGraves(page)
  await alterar.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(page.getByRole('status')).toContainText('Conta de Carlos Gomes alterada.')
  const carlos = page.getByRole('listitem').filter({ hasText: 'Carlos Gomes' })
  await expect(carlos).toContainText('Psiquiatra · CAPS AD Norte')

  await page.getByRole('button', { name: 'Inativar a Conta de Carlos Gomes' }).click()
  const inativar = page.getByRole('dialog', { name: 'Inativar a Conta de Carlos Gomes?' })
  await inativar.getByRole('button', { name: 'Inativar Conta' }).click()
  await expect(inativar.getByRole('alert')).toHaveText('Informe o motivo da inativação.')
  await inativar.getByLabel('Motivo da inativação').fill('Deixou a coordenação do CAPS.')
  await esperarSemViolacoesGraves(page)
  await inativar.getByRole('button', { name: 'Inativar Conta' }).click()

  await expect(page.getByRole('status')).toContainText('Conta de Carlos Gomes inativada.')
  await expect(carlos).toContainText('Inativada')
  await expect(carlos).toContainText('Motivo: Deixou a coordenação do CAPS.')
  await expect(page.getByRole('button', { name: 'Inativar a Conta de Carlos Gomes' })).toHaveCount(0)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
  await page.getByLabel('E-mail').fill(CONTAS.profissionalReferencia)
  await page.getByLabel('Senha').fill(SENHA_DEMO)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Motivo: Deixou a coordenação do CAPS.')
})

test('Profissional da UBS não abre o cadastro de Contas', async ({ page }) => {
  await entrarComo(page, CONTAS.profissionalUbs, '/contas')

  await expect(page.getByRole('heading', { name: 'Sem permissão' })).toBeVisible()
})
