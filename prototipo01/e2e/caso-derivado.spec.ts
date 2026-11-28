import { expect, test, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

const ORIGEM = '/solicitacoes/caso-discutido-claudia/caso'
const DERIVADO_DEMO = 'caso-derivado-claudia'

async function sair(page: Page) {
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
}

async function conferir(page: Page) {
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
}

test('UBS abre nova Solicitação a partir de Caso elegível, envia e UBS, Equipe e Coordenador navegam pelos vínculos', async ({
  page,
}) => {
  // 1. Profissional da UBS abre Caso Em acompanhamento com novo matriciamento "A definir" e vê o derivado de demonstração.
  await entrarComo(page, CONTAS.profissionalUbs, ORIGEM)
  const vinculosUbs = page.getByRole('region', { name: 'Novo matriciamento e vínculos do Caso' })
  await expect(vinculosUbs).toBeVisible()
  await expect(vinculosUbs.getByRole('link', { name: /MAT-.*-0132/ })).toBeVisible()
  await conferir(page)

  // 2. Cria nova Solicitação a partir deste Caso (US 134; ADR 0008).
  await vinculosUbs.getByRole('button', { name: 'Nova solicitação a partir deste Caso' }).click()

  await expect(page).toHaveURL(/\/solicitacoes\/[^/]+$/)
  await expect(
    page.getByRole('status').filter({ hasText: 'Nova solicitação criada a partir do Caso anterior' }),
  ).toBeVisible()
  await expect(page.getByText(/Solicitação aberta a partir do Caso MAT-.*-0137/)).toBeVisible()
  await expect(page.getByRole('link', { name: /Abrir Caso de origem \(MAT-.*-0137\)/ })).toBeVisible()
  // Campo copiado na etapa 1 já vem preenchido
  await expect(page.getByLabel(/Motivo do matriciamento/)).toContainText('Usuária com sintomas depressivos')
  await conferir(page)

  // 3. Vai à etapa 6 pelo resumo ou query string: confirmação começa desmarcada e sem Anexos.
  const casoDerivadoId = page.url().split('/solicitacoes/')[1].split('?')[0]
  await page.goto(`/#/solicitacoes/${casoDerivadoId}?etapa=6`)
  const confirmacao = page.getByRole('checkbox', { name: /Confirmo que as informações/ })
  await expect(confirmacao).not.toBeChecked()
  await expect(page.getByText('Nenhum arquivo inserido.')).toBeVisible()
  await conferir(page)

  // Marca confirmação e envia para o CAPS Geral Norte.
  await confirmacao.check()
  await page.getByRole('button', { name: 'Enviar solicitação' }).click()
  const dialogoEnvio = page.getByRole('dialog', { name: 'Enviar solicitação' })
  await dialogoEnvio.getByRole('button', { name: 'Confirmar envio' }).click()
  await expect(page.getByText(/Solicitação enviada ao CAPS Geral Norte com o protocolo MAT-.*-0158/)).toBeVisible()
  await expect(page.getByText(/Solicitação aberta a partir do Caso MAT-.*-0137/)).toBeVisible()
  await conferir(page)

  // Volta ao Caso de origem pelo link da faixa e vê ambos os Casos derivados (demo + novo).
  await page.getByRole('link', { name: /Abrir Caso de origem \(MAT-.*-0137\)/ }).click()
  await expect(page).toHaveURL(/\/solicitacoes\/caso-discutido-claudia\/caso/)
  const vinculosDepois = page.getByRole('region', { name: 'Novo matriciamento e vínculos do Caso' })
  await expect(vinculosDepois.getByText('Casos derivados (2)')).toBeVisible()
  await expect(vinculosDepois.getByRole('link', { name: /MAT-.*-0132/ })).toBeVisible()
  await expect(vinculosDepois.getByRole('link', { name: /MAT-.*-0158/ })).toBeVisible()
  await sair(page)

  // 4. Equipe do CAPS Geral Norte vê os vínculos bidirecionais e navega entre origem e derivado (US 135).
  await entrarComo(page, CONTAS.profissionalReferencia, '/equipe/casos/caso-discutido-claudia?aba=EM_ACOMPANHAMENTO')
  const vinculosEquipe = page.getByRole('region', { name: 'Novo matriciamento e vínculos do Caso' })
  await expect(vinculosEquipe).toBeVisible()
  await expect(vinculosEquipe.getByRole('button', { name: 'Nova solicitação a partir deste Caso' })).toHaveCount(0)
  await expect(vinculosEquipe.getByRole('link', { name: /MAT-.*-0132/ })).toBeVisible()
  await conferir(page)

  await vinculosEquipe.getByRole('link', { name: /MAT-.*-0132/ }).click()
  await expect(page).toHaveURL(new RegExp(`/equipe/casos/${DERIVADO_DEMO}`))
  await expect(
    page.getByRole('region', { name: 'Novo matriciamento e vínculos do Caso' }).getByRole('link', { name: /MAT-.*-0137/ }),
  ).toBeVisible()
  await conferir(page)
  await sair(page)

  // 5. Coordenador da RAPS consulta os vínculos somente para leitura e navega entre origem e derivado (US 23, 135).
  await entrarComo(page, CONTAS.coordenador, '/coordenacao/casos/caso-discutido-claudia')
  const vinculosCoord = page.getByRole('region', { name: 'Novo matriciamento e vínculos do Caso' })
  await expect(vinculosCoord.getByRole('button', { name: 'Nova solicitação a partir deste Caso' })).toHaveCount(0)
  await vinculosCoord.getByRole('link', { name: /MAT-.*-0132/ }).click()
  await expect(page).toHaveURL(new RegExp(`/coordenacao/casos/${DERIVADO_DEMO}`))
  await expect(
    page.getByRole('region', { name: 'Novo matriciamento e vínculos do Caso' }).getByRole('link', { name: /MAT-.*-0137/ }),
  ).toBeVisible()
  await conferir(page)
})
