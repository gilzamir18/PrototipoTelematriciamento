import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { CONTAS, entrarComo } from './sessao'

test('Profissional da UBS vê a tela inicial, acompanha os Casos da UBS e abre um Caso só para leitura', async ({
  page,
}) => {
  await entrarComo(page, CONTAS.profissionalUbs)

  // Tela inicial (pág. 10): saudação, atalhos, "Minhas Solicitações" e os cards fora do escopo.
  await expect(page.getByRole('heading', { level: 1, name: 'Olá, Equipe da UBS!' })).toBeVisible()
  const atalhos = page.getByRole('navigation', { name: 'Atalhos' })
  await expect(atalhos.getByRole('link', { name: 'Nova Solicitação de Apoio' })).toBeVisible()
  await expect(atalhos.getByText('Consultar Agenda')).toBeVisible()
  await expect(atalhos.getByRole('link', { name: 'Acompanhar Casos' })).toBeVisible()
  const minhas = page.getByRole('region', { name: 'Minhas Solicitações' })
  for (const coluna of ['Data', 'Tema', 'Estado', 'Próxima ação']) {
    await expect(minhas.getByRole('columnheader', { name: coluna })).toBeVisible()
  }
  await expect(minhas.getByRole('row')).toHaveCount(6) // cabeçalho + 5 Casos mais recentes
  for (const card of ['Rede de Apoio', 'Indicadores da Unidade', 'Avisos e Novidades']) {
    await expect(page.getByRole('region', { name: card })).toContainText('Fora do escopo do protótipo')
  }
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // "Acompanhar Casos": os Casos enviados de todas as eSF, com o estado em linguagem simples.
  await atalhos.getByRole('link', { name: 'Acompanhar Casos' }).click()
  const acompanhar = page.getByRole('region', { name: 'Acompanhar Casos' })
  for (const estado of [
    'Enviada',
    'Em análise',
    'Aguardando sua resposta',
    'Reunião agendada',
    'Em acompanhamento',
    'Concluída',
    'Devolvida',
  ]) {
    await expect(acompanhar.getByRole('cell', { name: estado, exact: true }).first()).toBeVisible()
  }
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // Caso enviado pela outra eSF da UBS (eSF Jacarandá): abas da pág. 18, só para leitura.
  await acompanhar.getByRole('link', { name: /Abrir o Caso MAT-\d{4}-0156/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Solicitação de apoio matricial' })).toBeVisible()
  await expect(page.getByText(/Protocolo: MAT-\d{4}-0156/)).toBeVisible()
  await expect(page.getByText('J.P.A. (', { exact: false })).toBeVisible()
  await expect(page.getByText('Aguardar a Equipe de matriciamento abrir o Caso')).toBeVisible()
  const abas = page.getByRole('tablist', { name: 'Partes da Solicitação' })
  for (const aba of ['Resumo do caso', 'História e intervenções', 'Família e território', 'Avaliação da equipe']) {
    await expect(abas.getByRole('tab', { name: aba })).toBeVisible()
  }
  await expect(abas.getByRole('tab', { name: /^Anexos/ })).toBeVisible()
  await expect(page.getByRole('tabpanel')).toContainText('Adolescente com sinais depressivos e conflito familiar')
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Salvar rascunho' })).toHaveCount(0)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // As abas andam pelo teclado.
  await abas.getByRole('tab', { name: 'História e intervenções' }).click()
  await expect(page.getByRole('tabpanel')).toContainText('Mudança de escola e entrada do padrasto na casa.')
  await page.keyboard.press('ArrowRight')
  await expect(abas.getByRole('tab', { name: 'Família e território' })).toBeFocused()
  await expect(page.getByRole('tabpanel')).toContainText('Mãe (38 anos), padrasto (42 anos) e o adolescente.')
  await abas.getByRole('tab', { name: 'Anexos (0)' }).click()
  await expect(page.getByRole('tabpanel')).toContainText('Nenhum arquivo inserido.')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})

test('o login volta ao endereço pedido com a etapa da Solicitação', async ({ page }) => {
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes/caso-rascunho-maria?etapa=3')

  await expect(page.getByText('Etapa 3 de 6')).toBeVisible()
})
