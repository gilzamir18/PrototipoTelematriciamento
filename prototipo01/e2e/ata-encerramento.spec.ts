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

test('a Equipe marca Caso não discutido, preenche a Ata e encerra a Reunião; Coordenador lê a Ata e UBS lê só o Registro', async ({
  page,
}) => {
  // 1. A Equipe inicia a Reunião presencial, discute e encerra M.S., e marca L.F.M. como não discutido.
  await entrarComo(page, CONTAS.profissionalReferencia, REUNIAO)
  await page.getByRole('button', { name: 'Iniciar reunião' }).click()
  const pauta = page.getByRole('region', { name: 'Pauta da Reunião' })
  await pauta.getByRole('button', { name: /Abrir discussão do Caso M\.S\./ }).click()

  // Preenche o Registro mínimo obrigatório e encerra M.S.
  const registro = page.getByRole('region', { name: 'Registro do encontro e encaminhamentos (obrigatório)' })
  await registro.getByLabel('Síntese da situação discutida no encontro').fill('Crises de pânico com idas à UPA.')
  await registro.getByLabel('Principais consensos e definições da equipe').fill('Manejo das crises na APS com apoio do CAPS.')
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('button', { name: 'Adicionar encaminhamento' }).click()
  await registro.getByLabel('Responsável').selectOption('APS')
  await registro.getByLabel('Encaminhamento / ação pactuada').fill('Consultas quinzenais na UBS.')
  await registro.getByLabel('Prazo').fill(hoje())
  await registro.getByRole('group', { name: /compartilhado\/validado com o usuário/ }).getByRole('radio', { name: 'Não' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('group', { name: /O usuário participou/ }).getByRole('radio', { name: 'Não' }).click()
  await registro.getByRole('checkbox', { name: 'Não se aplica' }).click()
  await registro.getByLabel('Principais contribuições do usuário').fill('Usuário não pôde comparecer; plano será validado na UBS.')
  await registro.getByRole('group', { name: /pactuação de condutas/ }).getByRole('radio', { name: 'Não' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('radio', { name: 'Não, não é necessário no momento.' }).click()
  await registro.getByRole('radio', { name: 'Não', exact: true }).click()
  await registro.getByRole('button', { name: 'Encerrar e registrar encontro' }).click()
  await page.getByRole('alertdialog', { name: 'Encerrar o Caso?' }).getByRole('button', { name: 'Encerrar Caso' }).click()
  await expect(pauta.getByRole('listitem').first()).toContainText('Encerrado')

  // Enquanto L.F.M. ainda aguarda, "Encerrar reunião" fica bloqueado.
  const ata = page.getByRole('region', { name: 'Ata da Reunião' })
  const encerrarReuniao = ata.getByRole('button', { name: 'Encerrar reunião' })
  await expect(encerrarReuniao).toHaveAttribute('aria-disabled', 'true')
  await expect(ata).toContainText('Caso que ainda aguarda')

  // Marca L.F.M. como não discutido.
  await pauta.getByRole('button', { name: /Marcar como não discutido o Caso L\.F\.M\./ }).click()
  const dialogoNaoDiscutido = page.getByRole('alertdialog', { name: 'Marcar Caso como não discutido?' })
  await expect(dialogoNaoDiscutido).toBeVisible()
  await conferir(page)
  await dialogoNaoDiscutido.getByRole('button', { name: 'Marcar como não discutido' }).click()
  await expect(pauta.getByRole('listitem').nth(1)).toContainText('Não discutido')
  await expect(ata).toContainText('Casos discutidos (1)')
  await expect(ata).toContainText('Casos não discutidos (1)')

  // Ainda bloqueado porque faltam presentes e texto geral na Ata.
  await expect(encerrarReuniao).toHaveAttribute('aria-disabled', 'true')
  await expect(ata).toContainText('complete a Ata')
  await conferir(page)

  // Preenche presentes da Equipe e texto geral, salva rascunho e encerra a Reunião.
  await ata.getByRole('checkbox', { name: /Carlos Gomes/ }).click()
  await ata.getByRole('checkbox', { name: /Ana Lima/ }).click()
  await ata
    .getByLabel('Texto geral da Ata')
    .fill('Caso M.S. discutido com definição de conduta na APS; Caso L.F.M. não discutido por falta de tempo e devolvido à Análise.')
  await ata.getByRole('button', { name: 'Salvar rascunho da Ata' }).click()
  await expect(ata.getByText(/Rascunho da Ata salvo às/)).toBeVisible()
  await expect(ata.getByText(/Última alteração da Ata: Carlos Gomes/)).toBeVisible()
  await expect(encerrarReuniao).not.toHaveAttribute('aria-disabled')
  await conferir(page)

  await encerrarReuniao.click()
  const dialogoEncerrar = page.getByRole('alertdialog', { name: 'Encerrar a Reunião?' })
  await expect(dialogoEncerrar).toBeVisible()
  await conferir(page)
  await dialogoEncerrar.getByRole('button', { name: 'Encerrar reunião' }).click()

  await expect(page.getByText('Realizada', { exact: true })).toBeVisible()
  await expect(ata.getByText('A Reunião foi encerrada: a Ata da Reunião é só para leitura.')).toBeVisible()
  await expect(ata.getByRole('textbox')).toHaveCount(0)
  await expect(ata.getByRole('button', { name: 'Encerrar reunião' })).toHaveCount(0)
  await conferir(page)

  // O Caso L.F.M. voltou para Em análise na Gestão do matriciamento (pronto para novo agendamento).
  await (await abrirMenu(page)).getByRole('link', { name: 'Início' }).click()
  await page.getByRole('navigation', { name: 'Abas da Gestão do matriciamento' }).getByRole('link', { name: /Em análise/ }).click()
  await expect(page.getByRole('region', { name: /Em análise/ })).toContainText('L.F.M.')
  await sair(page)

  // 2. O Coordenador da RAPS consulta Reuniões e Atas e lê a Ata só para leitura, sem botões de edição.
  await entrarComo(page, CONTAS.coordenador)
  await (await abrirMenu(page)).getByRole('link', { name: 'Reuniões e Atas' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Reuniões e Atas da rede' })).toBeVisible()
  await conferir(page)

  await page.getByLabel('Estado').selectOption('REALIZADA')
  const tabela = page.getByRole('region', { name: 'Tabela das Reuniões da rede' })
  await tabela.getByRole('link', { name: /Abrir a Reunião/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Reunião de matriciamento' })).toBeVisible()
  const ataConsulta = page.getByRole('region', { name: 'Ata da Reunião' })
  await expect(ataConsulta).toContainText('A Reunião foi encerrada: a Ata da Reunião é só para leitura.')
  await expect(page.getByRole('main').getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('checkbox')).toHaveCount(0)
  await conferir(page)
  await sair(page)

  // 3. A Profissional da UBS lê o Registro do seu Caso encerrado, mas não acessa a Ata da Reunião.
  await entrarComo(page, CONTAS.profissionalUbs, '/solicitacoes/caso-discutido-claudia/caso')
  await page.getByRole('link', { name: 'Ler o Registro do encontro' }).click()
  await expect(page.getByText('O Caso foi encerrado na Reunião: o Registro do encontro é só para leitura.')).toBeVisible()
  await conferir(page)

  await page.goto('/#/agenda/reuniao-realizada-claudia')
  await expect(page.getByRole('heading', { name: 'Sem permissão' })).toBeVisible()
})
