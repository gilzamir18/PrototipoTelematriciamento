import { expect, test, type Locator, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { CONTAS, entrarComo } from './sessao'

/** Escolhe um arquivo pelo botão do cartão, como a pessoa faria no seletor do sistema. */
async function anexar(page: Page, cartao: Locator, botao: string, nome: string, mimeType: string) {
  const seletor = page.waitForEvent('filechooser')
  await cartao.getByRole('button', { name: botao }).click()
  await (await seletor).setFiles({ name: nome, mimeType, buffer: Buffer.alloc(2048, 1) })
}

test('Profissional da UBS anexa genograma, ecomapa e outros documentos, vê "Arquivos anexados" e abre um Anexo', async ({
  page,
}) => {
  // Rascunho de demonstração com as etapas 1 a 5 completas e três Anexos.
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes/caso-rascunho-maria')
  await page.goto('/#/solicitacoes/caso-rascunho-maria?etapa=4')
  await expect(page.getByText('Etapa 4 de 6')).toBeVisible()

  // Etapa 4: genograma e ecomapa (pág. 14).
  const genograma = page.getByRole('region', { name: 'Genograma (opcional)' })
  await expect(genograma).toContainText('Formatos: PDF, PNG, JPG (até 10 MB).')
  await expect(genograma).toContainText('Arquivos anexados (1)')
  await expect(genograma).toContainText('genograma-familia-santos.png')

  // Formato inválido: mensagem clara, e nada entra na lista (RNF07).
  await anexar(page, genograma, 'Anexar genograma', 'planilha.xlsx', 'application/vnd.ms-excel')
  await expect(genograma.getByRole('alert')).toHaveText(
    'O arquivo "planilha.xlsx" não está num formato aceito. Anexe um arquivo PDF, PNG ou JPG.',
  )
  await expect(genograma).toContainText('Arquivos anexados (1)')
  await esperarSemViolacoesGraves(page)

  const ecomapa = page.getByRole('region', { name: 'Ecomapa (opcional)' })
  await anexar(page, ecomapa, 'Anexar ecomapa', 'ecomapa-atualizado.png', 'image/png')
  await expect(ecomapa.getByRole('status')).toHaveText('Arquivo "ecomapa-atualizado.png" anexado.')
  await expect(ecomapa).toContainText('Arquivos anexados (2)')
  await expect(ecomapa.getByRole('listitem').filter({ hasText: 'ecomapa-atualizado.png' })).toContainText(
    'PNG · 2 KB · enviado por Juliana Souza',
  )
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  await page.getByRole('button', { name: 'Avançar' }).click()
  await expect(page.getByText('Etapa 5 de 6')).toBeVisible()
  await page.getByRole('button', { name: 'Avançar' }).click()

  // Etapa 6: todos os Anexos da Solicitação (pág. 16).
  await expect(page.getByText('Etapa 6 de 6')).toBeVisible()
  const anexos = page.getByRole('region', { name: 'Anexos (opcional)' })
  await expect(anexos).toContainText('Arquivos anexados (4)')
  await anexar(page, anexos, 'Anexar arquivo', 'exames-laboratoriais.pdf', 'application/pdf')
  await expect(anexos).toContainText('Arquivos anexados (5)')
  await expect(anexos.getByRole('listitem')).toHaveCount(5)
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // Abrir um Anexo: aviso de visualização indisponível (US 58).
  const abrir = anexos.getByRole('button', { name: 'Abrir relatorio-acompanhamento-esf.pdf' })
  await abrir.click()
  const aviso = page.getByRole('dialog', { name: 'Visualização indisponível' })
  await expect(aviso).toContainText('A visualização de arquivos não está disponível no protótipo.')
  await expect(aviso).toContainText('relatorio-acompanhamento-esf.pdf')
  await esperarSemViolacoesGraves(page)
  await aviso.getByRole('button', { name: 'Entendi' }).click()
  await expect(aviso).toBeHidden()
  await expect(abrir).toBeFocused()

  // O resumo mostra os Anexos de cada etapa.
  await page.getByRole('button', { name: 'Visualizar resumo da solicitação' }).click()
  await expect(page.getByRole('region', { name: '4. Família e território' })).toContainText('ecomapa-atualizado.png')
  await expect(page.getByRole('region', { name: '6. Participação e envio' })).toContainText('exames-laboratoriais.pdf')
  await esperarSemViolacoesGraves(page)
})
