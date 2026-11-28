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

test('Profissional da UBS percorre as etapas 2 a 6, volta sem perder o que digitou e confere o resumo', async ({
  page,
}) => {
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes/caso-rascunho-antonio')

  // Etapa 1 do rascunho do colega: completa o que falta e avança.
  await page.getByLabel('Serviço matriciador (área de apoio)').selectOption({ label: 'CAPS Geral Norte' })
  await page.getByRole('checkbox', { name: /Apoio assistencial/ }).check()
  await page.getByRole('button', { name: 'Avançar' }).click()

  // Etapa 2: "Avançar" vazio lista o que falta, inclusive os três campos do Problema apresentado.
  await expect(page.getByText('Etapa 2 de 6')).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: '2. Contextualização do caso' })).toBeFocused()
  await page.getByRole('button', { name: 'Avançar' }).click()
  const pendencias = page.getByRole('alert')
  await expect(pendencias).toContainText('Descreva as Informações sobre a pessoa.')
  await expect(pendencias).toContainText('Problema apresentado: descreva a visão familiar.')
  await expect(page.getByText('Etapa 2 de 6')).toBeVisible()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  await page.getByRole('textbox', { name: 'Informações sobre a pessoa', exact: true }).fill('Homem de 45 anos, desempregado.')
  await page.getByRole('textbox', { name: 'Informações sobre a família', exact: true }).fill('Mora com a esposa.')
  await page.getByRole('textbox', { name: 'Informações sobre o ambiente', exact: true }).fill('Bairro com pouca oferta de lazer.')
  await page.getByLabel('Nas palavras da pessoa (usuário[a])').fill('Não consigo dormir.')
  await page.getByLabel('Visão familiar').fill('A esposa nota irritação.')
  await page.getByLabel('Opinião da equipe (profissionais da UBS)').fill('Ansiedade após a perda do emprego.')
  await expect(page.getByText('19/1.000 caracteres')).toBeVisible()
  await page.getByRole('button', { name: 'Avançar' }).click()

  // Etapa 3, e "Voltar" sem perder nada.
  await expect(page.getByText('Etapa 3 de 6')).toBeVisible()
  await page.getByLabel('Início do problema').fill('2026-01-10')
  await page.getByLabel('Fator desencadeante').fill('Demissão.')
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page.getByText('Etapa 2 de 6')).toBeVisible()
  await expect(page.getByLabel('Nas palavras da pessoa (usuário[a])')).toHaveValue('Não consigo dormir.')
  await expect(page.getByRole('list', { name: 'Etapas da solicitação' }).getByRole('listitem').nth(1)).toContainText(
    'concluída',
  )
  await page.getByRole('button', { name: 'Avançar' }).click()
  await expect(page.getByLabel('Fator desencadeante')).toHaveValue('Demissão.')
  await page.getByLabel('Manifestações sintomáticas').fill('Insônia e irritabilidade.')
  await page.getByLabel('Evolução do problema').fill('Piora nas últimas semanas.')
  await page.getByLabel('Intervenções biológicas ou psicossociais realizadas').fill('Consulta médica.')
  await page.getByLabel('Compartilhamento do caso').fill('Discutido na reunião da eSF.')
  await esperarSemViolacoesGraves(page)
  await page.getByRole('button', { name: 'Avançar' }).click()

  // Etapa 4.
  await expect(page.getByText('Etapa 4 de 6')).toBeVisible()
  await page.getByLabel('Configuração familiar').fill('Casal sem filhos.')
  await page.getByLabel('Rede de apoio').fill('Igreja e vizinhos.')
  await page.getByLabel('Condições do território e ambiente de vida').fill('Área urbana com saneamento.')
  await esperarSemViolacoesGraves(page)
  await page.getByRole('button', { name: 'Avançar' }).click()

  // Etapa 5: "Outra" exige o texto.
  await expect(page.getByText('Etapa 5 de 6')).toBeVisible()
  await page.getByLabel('Análise da equipe sobre o caso').fill('Sofrimento ligado ao desemprego.')
  await page.getByRole('checkbox', { name: 'Discussão clínica do caso' }).check()
  await page.getByRole('checkbox', { name: 'Outra (especifique)' }).check()
  await page.getByLabel('Objetivos esperados com o apoio matricial').fill('Definir condutas.')
  await page.getByLabel('Síntese da situação e foco da discussão com a equipe matriciadora').fill('Insônia e ansiedade.')
  await page.getByRole('button', { name: 'Avançar' }).click()
  await expect(page.getByRole('alert')).toContainText('Especifique a outra necessidade de apoio.')
  await esperarSemViolacoesGraves(page)
  await page.getByLabel('Outra necessidade de apoio').fill('Orientação sobre benefícios.')
  await page.getByRole('button', { name: 'Avançar' }).click()

  // Etapa 6, sem Anexos nem Envio por enquanto.
  await expect(page.getByText('Etapa 6 de 6')).toBeVisible()
  await page.getByRole('group', { name: /Participação da pessoa/ }).getByRole('radio', { name: 'Sim' }).check()
  await page.getByRole('group', { name: /Participação da família/ }).getByRole('radio', { name: 'Parcialmente' }).check()
  await page.getByRole('checkbox', { name: /Confirmo que as informações registradas são verdadeiras/ }).check()
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
  await page.getByRole('button', { name: 'Visualizar resumo da solicitação' }).click()

  // Resumo: a Solicitação inteira numa tela.
  await expect(page.getByRole('heading', { level: 1, name: 'Resumo da solicitação' })).toBeVisible()
  await expect(page.getByText('Etapa concluída')).toHaveCount(6)
  const etapa5 = page.getByRole('region', { name: '5. Avaliação da equipe' })
  await expect(etapa5).toContainText('Discussão clínica do caso; Outra: Orientação sobre benefícios.')
  await expect(page.getByRole('region', { name: '3. História e intervenções' })).toContainText('10/01/2026')
  await expect(page.getByRole('region', { name: '6. Participação e envio' })).toContainText('Parcialmente')
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)

  await page.getByRole('link', { name: 'Voltar para a etapa 6' }).click()
  await expect(page.getByRole('checkbox', { name: /Confirmo/ })).toBeChecked()

  // "Solicitações" continua ativo no menu dentro da Solicitação (pág. 11).
  const menu = await abrirMenu(page)
  await expect(menu.getByRole('link', { name: 'Solicitações' })).toHaveAttribute('data-active', 'true')
})

