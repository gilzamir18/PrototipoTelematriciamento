import { expect, test, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

const PERGUNTA = 'A usuária já fez tratamento psiquiátrico antes? Com quais medicações?'
const RESPOSTA = 'Fez acompanhamento no CAPS em 2019, com sertralina 50 mg por um ano.'

async function sair(page: Page) {
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
}

test('a Equipe pede informações, a UBS responde, e o Caso volta à Análise', async ({ page }) => {
  // A Profissional de Referência abre o Caso recebido e pede informações à UBS.
  await entrarComo(page, CONTAS.profissionalReferencia, '/equipe/casos/caso-enviado-raimunda')
  const caso = page.getByRole('region', { name: 'Solicitação de apoio matricial' })
  await caso.getByRole('region', { name: 'Ações' }).getByRole('button', { name: 'Solicitar informações adicionais' }).click()

  const dialogo = page.getByRole('dialog', { name: 'Solicitar informações adicionais' })
  await expect(dialogo).toContainText('UBS Santa Esperança')
  await dialogo.getByRole('button', { name: 'Enviar pergunta' }).click()
  await expect(dialogo.getByLabel('Pergunta à UBS')).toHaveAccessibleDescription(/Escreva a pergunta à UBS\./)
  await expect(dialogo.getByLabel('Pergunta à UBS')).toBeFocused()
  await dialogo.getByLabel('Pergunta à UBS').fill(PERGUNTA)
  await esperarSemViolacoesGraves(page)
  await dialogo.getByRole('button', { name: 'Enviar pergunta' }).click()

  await expect(dialogo).toHaveCount(0)
  await expect(caso.getByText('Pergunta enviada à UBS. O Caso agora aguarda a resposta dela.')).toBeVisible()
  await expect(caso).toBeFocused()
  const pedidos = caso.getByRole('region', { name: 'Pedidos de informações' })
  await expect(pedidos).toContainText(PERGUNTA)
  await expect(pedidos).toContainText('Carlos Gomes')
  await expect(pedidos).toContainText('A UBS ainda não respondeu.')
  await expect(caso.getByRole('region', { name: 'Ações' }).getByRole('button', { name: 'Solicitar informações adicionais' })).toHaveAccessibleDescription(
    'O Caso aguarda a resposta da UBS ao pedido de informações.',
  )
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // A UBS vê a pergunta no Caso e responde num campo próprio.
  await sair(page)
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes')
  const linha = page.getByRole('row').filter({ hasText: /MAT-\d{4}-0157/ })
  await expect(linha).toContainText('Aguardando sua resposta')
  await page.goto('/#/solicitacoes/caso-enviado-raimunda/caso')
  const daUbs = page.getByRole('region', { name: 'Pedidos de informações' })
  await expect(daUbs).toContainText(PERGUNTA)
  await daUbs.getByRole('button', { name: 'Enviar resposta' }).click()
  await expect(daUbs.getByLabel('Sua resposta à Equipe')).toHaveAccessibleDescription(/Escreva a resposta à Equipe\./)
  await daUbs.getByLabel('Sua resposta à Equipe').fill(RESPOSTA)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
  await daUbs.getByRole('button', { name: 'Enviar resposta' }).click()

  await expect(daUbs.getByText('Resposta enviada à Equipe. O Caso agora está "Em análise".')).toBeVisible()
  await expect(daUbs).toBeFocused()
  await expect(daUbs).toContainText(RESPOSTA)
  await expect(daUbs.getByLabel('Sua resposta à Equipe')).toHaveCount(0)
  await esperarSemViolacoesGraves(page)

  // A Equipe vê a resposta e pode seguir a Análise.
  await sair(page)
  await entrarComo(page, CONTAS.matriciador, '/equipe/casos/caso-enviado-raimunda?aba=EM_ANALISE')
  const deVolta = page.getByRole('region', { name: 'Solicitação de apoio matricial' })
  await expect(deVolta.getByRole('region', { name: 'Pedidos de informações' })).toContainText(RESPOSTA)
  await expect(deVolta.getByRole('region', { name: 'Pedidos de informações' })).toContainText('Juliana Souza')
  await expect(deVolta.getByRole('region', { name: 'Ações' }).getByRole('button', { name: 'Solicitar informações adicionais' })).toBeEnabled()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})
