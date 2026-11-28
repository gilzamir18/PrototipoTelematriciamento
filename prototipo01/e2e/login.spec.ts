import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo, SENHA_DEMO } from './sessao'

test('sem sessão, o protótipo abre na tela de entrada, que passa no axe', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByText('Protótipo — todos os dados são fictícios')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Contas de demonstração' })).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})

test('senha errada mostra mensagem clara; a certa leva à tela inicial com a identificação no topo', async ({ page }) => {
  await page.goto('/#/entrar')
  await page.getByLabel('E-mail').fill(CONTAS.profissionalUbs)
  await page.getByLabel('Senha').fill('errada')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()

  await expect(page.getByRole('alert')).toContainText('E-mail ou senha incorretos')
  await esperarSemViolacoesGraves(page)

  await page.getByLabel('Senha').fill(SENHA_DEMO)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Olá, Equipe da UBS!' })).toBeVisible()
  await expect(page.getByRole('banner')).toContainText('Juliana Souza')
  await expect(page.getByRole('banner')).toContainText('Enfermeira(o) · UBS Santa Esperança')
  await expect(page.getByRole('button', { name: /notificações/i })).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})

const PERFIS = [
  { perfil: 'Profissional da UBS', titulo: 'Olá, Equipe da UBS!', lado: 'ubs' },
  { perfil: 'Profissional de Referência', titulo: 'Gestão do matriciamento – CAPS Geral Norte', lado: 'equipe' },
  { perfil: 'Matriciador', titulo: 'Gestão do matriciamento – CAPS Geral Norte', lado: 'equipe' },
  { perfil: 'Coordenador da RAPS', titulo: 'Coordenação da RAPS', lado: 'ubs' },
  { perfil: 'Administrador do sistema', titulo: 'Administração do sistema', lado: 'ubs' },
]

for (const { perfil, titulo, lado } of PERFIS) {
  test(`${perfil} entra com um clique e cai na sua tela inicial`, async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: new RegExp(`^${perfil}`) }).first().click()

    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-lado', lado)
    const menu = await abrirMenu(page)
    await expect(menu.getByRole('link', { name: 'Início' })).toHaveAttribute('aria-current', 'page')
    await esperarSemViolacoesGraves(page)
    await esperarSemRolagemHorizontal(page)
  })
}

test('Conta inativada é impedida de entrar e vê o motivo', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Roberto Alves/ }).click()

  await expect(page.getByRole('alert')).toContainText(
    'Esta Conta foi inativada e não pode entrar. Motivo: Profissional transferido para outro município.',
  )
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
})

test('endereço de uma tela de outro Perfil mostra "sem permissão"', async ({ page }) => {
  await entrarComo(page, CONTAS.profissionalUbs)

  await page.goto('/#/equipe')

  await expect(page.getByRole('heading', { level: 1, name: 'Sem permissão' })).toBeVisible()
  await esperarSemViolacoesGraves(page)
})

test('link aberto sem sessão volta à tela pedida depois de entrar', async ({ page }) => {
  await entrarComo(page, CONTAS.matriciador, '/equipe')

  await expect(page).toHaveURL(/#\/equipe$/)
})

test('itens fora do escopo levam a uma tela própria, e Sair volta à entrada', async ({ page }) => {
  await entrarComo(page, CONTAS.profissionalReferencia)

  await (await abrirMenu(page)).getByRole('link', { name: 'Relatórios' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Relatórios' })).toBeVisible()
  await expect(page.getByText('Fora do escopo do protótipo.')).toBeVisible()
  await esperarSemViolacoesGraves(page)

  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  await page.goto('/#/equipe')
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
})

test('o estado sobrevive a recarregar, e restaurar os dados pede confirmação', async ({ page }) => {
  await entrarComo(page, CONTAS.coordenador)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Coordenação da RAPS' })).toBeVisible()

  await page.getByRole('button', { name: 'Restaurar dados de demonstração' }).click()
  const confirmacao = page.getByRole('alertdialog', { name: 'Restaurar os dados de demonstração?' })
  await expect(confirmacao).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await confirmacao.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Coordenação da RAPS' })).toBeVisible()

  await page.getByRole('button', { name: 'Restaurar dados de demonstração' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Restaurar' }).click()

  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('Os dados de demonstração foram restaurados. Entre novamente.')
})
