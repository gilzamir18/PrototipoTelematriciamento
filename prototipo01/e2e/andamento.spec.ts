import { expect, test, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

/** Dados de demonstração: Reunião presencial do CAPS Geral Norte, hoje às 14h, com os Casos do Mateus e da Lúcia. */
const REUNIAO = '/agenda/reuniao-presencial-mateus'
const CASO_DA_UBS = '/solicitacoes/caso-reuniao-mateus/caso'

/** Hoje em Brasília, `AAAA-MM-DD`: o prazo dos Encaminhamentos não pode ser anterior à Reunião. */
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

async function sair(page: Page) {
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
}

async function conferir(page: Page) {
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
}

test('a Equipe inicia a Reunião presencial, a UBS preenche o Registro do encontro e a Equipe encerra o Caso', async ({ page }) => {
  // A Equipe abre a Reunião de hoje pela Agenda.
  await entrarComo(page, CONTAS.profissionalReferencia)
  await (await abrirMenu(page)).getByRole('link', { name: 'Agenda' }).click()
  const cartao = page.getByRole('article').filter({ hasText: 'Sala de reuniões do CAPS Geral Norte' })
  await cartao.getByRole('link', { name: /Abrir a Reunião/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Reunião de matriciamento' })).toBeVisible()
  const pauta = page.getByRole('region', { name: 'Pauta da Reunião' })
  await expect(pauta.getByRole('listitem')).toHaveCount(2)
  await expect(pauta.getByRole('listitem').first()).toContainText('14:00 às 15:00')
  await expect(pauta.getByRole('listitem').first()).toContainText('Aguardando')
  await conferir(page)

  // Iniciar reunião e abrir a discussão do primeiro Caso.
  await page.getByRole('button', { name: 'Iniciar reunião' }).click()
  await expect(page.getByRole('status')).toContainText('Reunião iniciada')
  await expect(page.getByText('Em andamento', { exact: true })).toBeVisible()
  await pauta.getByRole('button', { name: /Abrir discussão do Caso M\.S\./ }).click()
  await expect(pauta.getByRole('listitem').first()).toContainText('Em discussão')
  const outro = pauta.getByRole('button', { name: /Abrir discussão do Caso L\.F\.M\./ })
  await expect(outro).toHaveAttribute('aria-disabled', 'true')
  const registro = page.getByRole('region', { name: 'Registro do encontro e encaminhamentos (obrigatório)' })
  const secoes = registro.getByRole('navigation', { name: 'Seções do Registro do encontro' })
  await expect(secoes.getByRole('button')).toHaveCount(6)
  await conferir(page)

  // "Encerrar" fica bloqueado, com a explicação, enquanto faltar seção obrigatória.
  await secoes.getByRole('button', { name: 'Encerramento do encontro' }).click()
  const encerrar = registro.getByRole('button', { name: 'Encerrar e registrar encontro' })
  await expect(encerrar).toHaveAttribute('aria-disabled', 'true')
  await expect(registro.getByText(/preencha as seções obrigatórias do Registro do encontro: Discussão assistencial/)).toBeVisible()
  await conferir(page)
  await sair(page)

  // A Profissional da UBS participante preenche o Registro, seção a seção.
  await entrarComo(page, CONTAS.profissionalUbs, CASO_DA_UBS)
  await page.getByRole('link', { name: 'Preencher o Registro do encontro' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Registro do encontro' })).toBeVisible()
  await conferir(page)

  await page.getByLabel('Síntese da situação discutida no encontro').fill('Crises de pânico com idas frequentes à UPA.')
  await page.getByLabel('Principais consensos e definições da equipe').fill('Manejo das crises na APS com apoio do CAPS.')
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByText(/Rascunho salvo às/)).toBeVisible()
  await expect(page.getByText(/Última alteração: Juliana Souza/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Discussão assistencial (concluída)' })).toBeVisible()

  await page.getByRole('button', { name: 'Avançar' }).click()
  await expect(page.getByRole('heading', { name: /Apoio técnico-pedagógico/ })).toBeFocused()
  await page.getByRole('checkbox', { name: 'Orientação técnica' }).click()
  await page.getByRole('button', { name: 'Avançar' }).click()

  await page.getByRole('button', { name: 'Adicionar encaminhamento' }).click()
  await page.getByLabel('Responsável').selectOption('APS')
  await page.getByLabel('Encaminhamento / ação pactuada').fill('Consultas quinzenais com a enfermeira.')
  await page.getByLabel('Prazo').fill(hoje())
  await page.getByRole('group', { name: /compartilhado\/validado com o usuário/ }).getByRole('radio', { name: 'Sim' }).click()
  await page.getByRole('checkbox', { name: 'Usuário' }).click()
  await conferir(page)
  await page.getByRole('button', { name: 'Avançar' }).click()

  await page.getByRole('group', { name: /O usuário participou/ }).getByRole('radio', { name: 'Sim' }).click()
  await page.getByRole('checkbox', { name: 'Participação síncrona (na sala)' }).click()
  await page.getByLabel('Principais contribuições do usuário').fill('Quer voltar a trabalhar e aceita o acompanhamento.')
  await page.getByRole('group', { name: /pactuação de condutas/ }).getByRole('radio', { name: 'Sim' }).click()
  await page.getByRole('button', { name: 'Avançar' }).click()
  await page.getByRole('button', { name: 'Avançar' }).click()

  await page.getByRole('radio', { name: 'Sim, vamos construir o PTS.' }).click()
  await page.getByRole('radio', { name: 'A definir (conforme evolução do caso)' }).click()
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByText(/Rascunho salvo às/)).toBeVisible()
  // Encerrar o Caso cabe à Equipe da Reunião.
  await expect(page.getByRole('button', { name: 'Encerrar e registrar encontro' })).toHaveCount(0)
  await expect(page.getByText('a Equipe da Reunião já pode encerrar o Caso', { exact: false })).toBeVisible()
  await conferir(page)
  await sair(page)

  // A Equipe encerra o Caso, que passa a Em acompanhamento, e o Registro fica só para leitura.
  await entrarComo(page, CONTAS.matriciador, REUNIAO)
  await registro.getByRole('navigation', { name: 'Seções do Registro do encontro' }).getByRole('button', { name: /Encerramento do encontro/ }).click()
  await registro.getByRole('button', { name: 'Encerrar e registrar encontro' }).click()
  const confirmacao = page.getByRole('alertdialog', { name: 'Encerrar o Caso?' })
  await expect(confirmacao).toBeVisible()
  await conferir(page)
  await confirmacao.getByRole('button', { name: 'Encerrar Caso' }).click()
  const modalPts = page.getByRole('alertdialog', { name: 'Caso encerrado na Reunião' })
  await expect(modalPts).toBeVisible()
  await modalPts.getByRole('button', { name: 'Preencher depois' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Caso encerrado' })).toBeVisible()
  await expect(pauta.getByRole('listitem').first()).toContainText('Encerrado')
  await expect(pauta.getByRole('listitem').first()).toContainText(/encerrada às \d\d:\d\d/)
  await expect(registro.getByText('O Caso foi encerrado na Reunião: o Registro do encontro é só para leitura.')).toBeVisible()
  await expect(registro.getByText('Consultas quinzenais com a enfermeira.')).toBeVisible()
  await expect(registro.getByRole('textbox')).toHaveCount(0)
  await expect(pauta.getByRole('button', { name: /Abrir discussão do Caso L\.F\.M\./ })).not.toHaveAttribute('aria-disabled')
  await conferir(page)
})
