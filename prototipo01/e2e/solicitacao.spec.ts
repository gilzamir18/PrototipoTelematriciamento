import { expect, test } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

test('Profissional da UBS inicia a Solicitação, cadastra o Usuário do SUS, salva o rascunho e conclui a etapa 1', async ({
  page,
}) => {
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes')

  // Rascunhos da UBS, inclusive o do colega de outra eSF (dados de demonstração).
  await expect(page.getByRole('heading', { level: 1, name: 'Solicitações' })).toBeVisible()
  const rascunhos = page.getByRole('region', { name: 'Rascunhos da UBS' })
  await expect(rascunhos.getByRole('listitem').filter({ hasText: 'Antônio Sousa Pereira' })).toContainText(
    'Renato Farias',
  )
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  await page.getByRole('link', { name: 'Nova solicitação' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Nova solicitação de apoio matricial (pré-matriciamento)' }),
  ).toBeVisible()
  const etapas = page.getByRole('list', { name: 'Etapas da solicitação' })
  await expect(etapas.getByRole('listitem')).toHaveCount(6)
  await expect(etapas.locator('[aria-current="step"]')).toContainText('Identificação e solicitação')
  await expect(page.getByText('Etapa 1 de 6')).toBeVisible()
  await expect(page.getByText(/não substitui os fluxos de atendimento de urgência e emergência/)).toBeVisible()
  await expect(page.getByLabel('Unidade de Saúde (CSF/UBS)')).toHaveValue('UBS Santa Esperança')
  await expect(page.getByLabel('Equipe solicitante')).toHaveValue('esf-ipe')

  // Rascunho com campos vazios: o Caso nasce no primeiro salvar.
  await page.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Rascunho salvo' })).toBeVisible()
  await expect(page).toHaveURL(/#\/solicitacoes\/[^/]+$/)

  // "Avançar" diz o que falta, sem sair da etapa.
  await page.getByRole('button', { name: 'Avançar' }).click()
  const pendencias = page.getByRole('alert')
  await expect(pendencias).toContainText('Escolha ou cadastre o Usuário(a).')
  await expect(pendencias).toContainText('Descreva o Motivo do matriciamento.')
  await expect(page.getByText('Etapa 1 de 6')).toBeVisible()
  await esperarSemViolacoesGraves(page)

  // Usuário(a): busca sem resultado e cadastro ali mesmo, com CPF/CNS só mascarado.
  await page.getByRole('button', { name: 'Buscar ou cadastrar Usuário(a)' }).click()
  const dialogo = page.getByRole('dialog', { name: 'Usuário(a) da Solicitação' })
  await dialogo.getByLabel('Buscar por nome, data de nascimento (DD/MM/AAAA) ou identificador').fill('Joana Pereira')
  await expect(dialogo.getByText('Nenhum Usuário do SUS encontrado.')).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await dialogo.getByRole('button', { name: 'Cadastrar novo Usuário do SUS' }).click()
  await dialogo.getByLabel('Nome completo').fill('Joana Pereira Lima')
  await dialogo.getByLabel('Data de nascimento').fill('1990-03-12')
  await dialogo.getByLabel('Município de residência').fill('Fortaleza')
  await dialogo.getByLabel('CPF/CNS (opcional)').fill('703.456.789-01')
  await dialogo.getByRole('button', { name: 'Cadastrar e usar na Solicitação' }).click()
  await expect(dialogo.getByText(/não guarda CPF\/CNS completo/)).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await dialogo.getByLabel('CPF/CNS (opcional)').fill('703.XXX.XXX-XX')
  await dialogo.getByRole('button', { name: 'Cadastrar e usar na Solicitação' }).click()
  await expect(dialogo).toBeHidden()
  await expect(page.getByRole('group', { name: 'Usuário(a)' })).toContainText('Joana Pereira Lima (US-000107)')
  await expect(page.getByLabel('CPF/CNS (opcional)')).toHaveValue('703.XXX.XXX-XX')

  // Restante da etapa 1.
  await page.getByLabel('Serviço matriciador (área de apoio)').selectOption({ label: 'CAPS AD Norte' })
  await page.getByRole('radio', { name: 'Alto' }).check()
  await page.getByRole('checkbox', { name: /Apoio técnico-pedagógico/ }).check()
  await page.getByLabel('Motivo do matriciamento').fill('Discutir estratégias de cuidado.')
  await expect(page.getByText('32/1.000 caracteres')).toBeVisible()

  await page.getByRole('button', { name: 'Avançar' }).click()
  await expect(page.locator('[aria-current="step"]')).toContainText('Contextualização do caso')
  await expect(etapas.getByRole('listitem').first()).toContainText('concluída')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  // O rascunho aparece na lista da UBS.
  const menu = await abrirMenu(page)
  await menu.getByRole('link', { name: 'Solicitações' }).click()
  await expect(rascunhos.getByRole('listitem').filter({ hasText: 'Joana Pereira Lima (US-000107)' })).toContainText(
    'Juliana Souza',
  )
})

test('colega de outra eSF da mesma UBS continua o rascunho', async ({ page }) => {
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes')

  await page
    .getByRole('region', { name: 'Rascunhos da UBS' })
    .getByRole('listitem')
    .filter({ hasText: 'Antônio Sousa Pereira' })
    .getByRole('link', { name: /Continuar/ })
    .click()

  await expect(page.getByLabel('Equipe solicitante')).toHaveValue('esf-jacaranda')
  await expect(page.getByRole('group', { name: 'Usuário(a)' })).toContainText('Antônio Sousa Pereira (US-000102)')
  await expect(page.getByRole('radio', { name: 'Médio' })).toBeChecked()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
})

test('Profissional da UBS de outra UBS não abre o rascunho e vê o motivo', async ({ page }) => {
  await entrarComo(page, 'luana.prado@exemplo.org', '/solicitacoes/caso-rascunho-maria')

  await expect(page.getByRole('heading', { level: 1, name: 'Sem permissão' })).toBeVisible()
  await expect(page.getByText('Sem permissão: esta Solicitação é de outra UBS.')).toBeVisible()
  await esperarSemViolacoesGraves(page)
})
