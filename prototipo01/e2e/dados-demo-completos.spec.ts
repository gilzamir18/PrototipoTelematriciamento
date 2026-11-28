import { expect, test, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

async function sair(page: Page) {
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
}

async function conferir(page: Page) {
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
}

test('sessão de validação navega pelos cenários prontos dos dados de demonstração completos (US 144–146)', async ({
  page,
}) => {
  // 1. Coordenador da RAPS vê Reuniões nas 2 Regiões e nos 4 estados (Agendada, Em andamento, Realizada e Cancelada).
  await entrarComo(page, CONTAS.coordenador, '/coordenacao/reunioes')
  await expect(page.getByRole('heading', { level: 1, name: 'Reuniões e Atas' })).toBeVisible()
  const tabelaReunioes = page.getByRole('main')
  await expect(tabelaReunioes).toContainText('Região Norte')
  await expect(tabelaReunioes).toContainText('Região Sul')
  await expect(tabelaReunioes).toContainText('Agendada')
  await expect(tabelaReunioes).toContainText('Em andamento')
  await expect(tabelaReunioes).toContainText('Realizada')
  await expect(tabelaReunioes).toContainText('Cancelada')
  await conferir(page)

  // Reunião remota de hoje às 14h com 3 Casos de 2 UBS às 14:25, 15:25 e 16:25.
  await page.goto('/#/coordenacao/reunioes/reuniao-remota-beatriz')
  const principal = page.getByRole('main')
  await expect(principal).toContainText('CAPS Geral Norte')
  await expect(principal).toContainText('Remoto (telematriciamento)')
  await expect(principal).toContainText('14:25')
  await expect(principal).toContainText('15:25')
  await expect(principal).toContainText('16:25')
  await expect(principal).toContainText('UBS Santa Esperança')
  await expect(principal).toContainText('UBS Centro')
  await conferir(page)

  // Reunião realizada com Ata, Caso discutido e Caso não discutido.
  await page.goto('/#/coordenacao/reunioes/reuniao-realizada-claudia')
  await expect(principal).toContainText('Realizada')
  await expect(principal).toContainText('Casos discutidos (1)')
  await expect(principal).toContainText('Casos não discutidos (1)')
  await expect(principal).toContainText(/MAT-\d{4}-0137/)
  await expect(principal).toContainText(/MAT-\d{4}-0138/)
  await conferir(page)
  await sair(page)

  // 2. Equipe do CAPS Geral Sul abre a Reunião EM_ANDAMENTO e entra direto na sala simulada com o Caso em discussão.
  await entrarComo(page, 'beatriz.monteiro@exemplo.org', '/agenda/reuniao-em-andamento-sonia')
  await expect(principal).toContainText('Em andamento')
  await expect(principal).toContainText(/MAT-\d{4}-0131/)
  await expect(principal).toContainText('Em discussão')
  await conferir(page)

  await page.getByRole('link', { name: 'Acessar sala do telematriciamento' }).click()
  await expect(page).toHaveURL(/\/agenda\/reuniao-em-andamento-sonia\/sala/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Telematriciamento')
  await expect(principal).toContainText('S.M.F.')
  await expect(principal).toContainText('Registro do encontro e encaminhamentos (obrigatório)')
  await conferir(page)
  await sair(page)

  // 3. UBS Santa Esperança abre Caso aguardando informações, Caso devolvido, PTS definitivo e Caso derivado.
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes/caso-aguardando-francisca/caso')
  await expect(principal).toContainText('Aguardando sua resposta')
  await expect(principal).toContainText('rastreio cognitivo')
  await conferir(page)

  await page.goto('/#/solicitacoes/caso-devolvido-maria/caso')
  await expect(principal).toContainText('Devolvida')
  await expect(principal).toContainText('AUDIT-C')
  await conferir(page)

  await page.goto('/#/pts/caso-discutido-claudia')
  await expect(principal).toContainText('Projeto Terapêutico Singular')
  await expect(principal).toContainText('Definitivo')
  await conferir(page)

  await page.goto('/#/solicitacoes/caso-derivado-claudia/caso')
  await expect(principal).toContainText(/MAT-\d{4}-0132/)
  await expect(principal).toContainText(/MAT-\d{4}-0137/)
  await conferir(page)
})
