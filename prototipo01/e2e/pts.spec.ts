import { expect, test, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

const REUNIAO = '/agenda/reuniao-presencial-mateus'

const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

async function sair(page: Page) {
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
}

async function conferir(page: Page) {
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
}

test('encerrar Caso com PTS oferece preencher agora, salva rascunho e definitivo, lista no menu PTS, bloqueia concluído e Coordenador só lê', async ({
  page,
}) => {
  // 1. Equipe inicia a Reunião de hoje, discute M.S. com "Construir PTS = Sim" e encerra o Caso.
  await entrarComo(page, CONTAS.profissionalReferencia, REUNIAO)
  await page.getByRole('button', { name: 'Iniciar reunião' }).click()
  const pauta = page.getByRole('region', { name: 'Pauta da Reunião' })
  await pauta.getByRole('button', { name: /Abrir discussão do Caso M\.S\./ }).click()

  const registro = page.getByRole('region', { name: 'Registro do encontro e encaminhamentos (obrigatório)' })
  await registro.getByLabel('Síntese da situação discutida no encontro').fill('Crises de pânico recorrentes.')
  await registro.getByLabel('Principais consensos e definições da equipe').fill('Cuidado compartilhado com PTS.')
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('button', { name: 'Adicionar encaminhamento' }).click()
  await registro.getByLabel('Responsável').selectOption('APS')
  await registro.getByLabel('Encaminhamento / ação pactuada').fill('Consultas quinzenais na UBS.')
  await registro.getByLabel('Prazo').fill(hoje())
  await registro.getByRole('group', { name: /compartilhado\/validado com o usuário/ }).getByRole('radio', { name: 'Sim' }).click()
  await registro.getByRole('checkbox', { name: 'Usuário' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('group', { name: /O usuário participou/ }).getByRole('radio', { name: 'Sim' }).click()
  await registro.getByRole('checkbox', { name: 'Participação síncrona (na sala)' }).click()
  await registro.getByLabel('Principais contribuições do usuário').fill('Concorda com o acompanhamento compartilhado.')
  await registro.getByRole('group', { name: /pactuação de condutas/ }).getByRole('radio', { name: 'Sim' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('radio', { name: 'Sim, vamos construir o PTS.' }).click()
  await registro.getByRole('radio', { name: 'A definir (conforme evolução do caso)' }).click()
  await registro.getByRole('button', { name: 'Encerrar e registrar encontro' }).click()
  await page.getByRole('alertdialog', { name: 'Encerrar o Caso?' }).getByRole('button', { name: 'Encerrar Caso' }).click()

  // 2. Modal pós-encerramento oferece "Preencher depois" ou "Preencher PTS agora" (US 130, pág. 29).
  const modalPts = page.getByRole('alertdialog', { name: 'Caso encerrado na Reunião' })
  await expect(modalPts).toBeVisible()
  await expect(modalPts.getByRole('button', { name: 'Preencher depois' })).toBeVisible()
  await expect(modalPts.getByRole('button', { name: 'Preencher PTS agora' })).toBeVisible()
  await conferir(page)
  await modalPts.getByRole('button', { name: 'Preencher PTS agora' }).click()

  // 3. Tela de construção do PTS (US 131, 132, pág. 30): rascunho, validação de obrigatórios e definitivo.
  await expect(page.getByRole('heading', { level: 1, name: 'Projeto Terapêutico Singular (PTS)' })).toBeVisible()
  await expect(page.getByText(/M\.S\. \(\d+ anos\)/)).toBeVisible()
  await conferir(page)

  await page.getByLabel(/1\. Diagnóstico/).fill('Crises de pânico com idas frequentes à UPA e afastamento do trabalho.')
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByRole('status')).toContainText('Rascunho do PTS salvo às')
  await expect(page.getByText('PTS: Rascunho')).toBeVisible()
  await expect(page.getByText(/Última alteração: Carlos Gomes/)).toBeVisible()

  // Tentar salvar como definitivo faltando campos recusa e foca o primeiro campo faltando.
  await page.getByRole('button', { name: 'Salvar PTS' }).click()
  await expect(page.getByText('Defina os objetivos do cuidado.').first()).toBeVisible()
  await expect(page.getByLabel(/2\. Objetivos do cuidado/)).toBeFocused()
  await conferir(page)

  // Preenche todos os campos obrigatórios e salva como definitivo.
  await page.getByLabel(/2\. Objetivos do cuidado/).fill('Reduzir frequência das crises de pânico e retomar rotina laboral.')
  await page.getByLabel(/3\. Metas e ações/).fill('Consultas quinzenais na UBS e grupo de manejo da ansiedade no CAPS em 30 dias.')
  await page.getByLabel(/4\. Responsabilidades/).fill('APS: seguimento quinzenal; CAPS: grupo terapêutico; Usuário: registro das crises.')
  await page.getByLabel(/5\. Avaliação e revisão/).fill('Reavaliação conjunta em 30 dias com revisão de metas conforme evolução.')
  await page.getByRole('button', { name: 'Salvar PTS' }).click()
  await expect(page.getByRole('status')).toContainText('PTS salvo como definitivo às')
  await expect(page.getByText('PTS: Definitivo')).toBeVisible()
  await conferir(page)
  await sair(page)

  // 4. Profissional da UBS acessa menu "PTS" (US 133), edita em acompanhamento e lê PTS de Caso concluído (US 137).
  await entrarComo(page, CONTAS.profissionalUbs)
  await (await abrirMenu(page)).getByRole('link', { name: 'PTS' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Projeto Terapêutico Singular (PTS)' })).toBeVisible()
  const tabela = page.getByRole('region', { name: 'Tabela dos PTS' })
  await expect(tabela).toContainText(/M\.S\. \(\d+ anos\)/)
  await expect(tabela).toContainText('C.R.G.')
  await expect(tabela).toContainText('R.C.B.')
  await conferir(page)

  // Abre o PTS do Caso concluído: somente leitura (US 137).
  await tabela.getByRole('link', { name: /Ler PTS do Caso MAT-.*-0151/ }).click()
  await expect(page.getByText('O Caso foi concluído: o PTS é só para leitura.')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Salvar PTS' })).toHaveCount(0)
  await conferir(page)
  await sair(page)

  // 5. Coordenador da RAPS consulta a lista de PTS e abre um PTS em acompanhamento só para leitura (US 23).
  await entrarComo(page, CONTAS.coordenador)
  await (await abrirMenu(page)).getByRole('link', { name: 'PTS' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Projeto Terapêutico Singular (PTS)' })).toBeVisible()
  const tabelaCoordenador = page.getByRole('region', { name: 'Tabela dos PTS' })
  await expect(tabelaCoordenador).toContainText('C.R.G.')
  await expect(tabelaCoordenador.getByRole('link', { name: /Editar PTS/ })).toHaveCount(0)
  await conferir(page)

  await tabelaCoordenador.getByRole('link', { name: /Ler PTS do Caso MAT-.*-0137/ }).click()
  await expect(page.getByText('Consulta da Coordenação da RAPS: o PTS é só para leitura.')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await conferir(page)
})
