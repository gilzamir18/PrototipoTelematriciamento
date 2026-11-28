import { expect, test, type Page } from '@playwright/test'
import { esperarSemRolagemHorizontal, esperarSemViolacoesGraves } from './axe'
import { abrirMenu, CONTAS, entrarComo } from './sessao'

const REMOTA_SALA = '/agenda/reuniao-remota-beatriz/sala'
const LUANA = 'luana.prado@exemplo.org' // UBS Centro, eSF Aroeira (Caso D.S.R., 15:25)

const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

async function sair(page: Page) {
  await abrirMenu(page)
  await page.getByRole('button', { name: 'Sair' }).click()
}

async function conferir(page: Page) {
  await esperarSemViolacoesGraves(page)
  await esperarSemRolagemHorizontal(page)
}

test('percurso da sala simulada com privacidade por Caso: iniciar, abrir Caso, espera de outra UBS, entrar pela UBS, Registro e encerrar', async ({
  page,
}) => {
  // 1. Equipe (Carlos Gomes) abre a Reunião remota de hoje pela Agenda, inicia e acessa a sala.
  await entrarComo(page, CONTAS.profissionalReferencia)
  await (await abrirMenu(page)).getByRole('link', { name: 'Agenda' }).click()
  const cartaoRemoto = page.getByRole('article').filter({ hasText: 'Sala virtual da plataforma' })
  await cartaoRemoto.getByRole('link', { name: /Abrir a Reunião/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Reunião de matriciamento' })).toBeVisible()
  await page.getByRole('button', { name: 'Iniciar reunião' }).click()
  await expect(page.getByRole('status')).toContainText('Reunião iniciada')
  await page.getByRole('link', { name: 'Acessar sala do telematriciamento' }).click()

  await expect(page.getByRole('heading', { level: 1, name: /Sala de Telematriciamento/ })).toBeVisible()
  await expect(page.getByText('Ao vivo', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Tempo decorrido na sala')).toContainText(/\d\d:\d\d:\d\d/)
  await expect(page.getByRole('button', { name: 'Chat' })).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByText('Não disponível no protótipo')).toBeVisible()
  await conferir(page)

  // Abre a discussão do primeiro Caso (B.N.S., UBS Santa Esperança, Juliana Souza).
  const pauta = page.getByRole('region', { name: 'Pauta da Reunião na sala' })
  await pauta.getByRole('button', { name: /Abrir discussão do Caso B\.N\.S\./ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Caso: B.N.S.')
  const grade = page.getByRole('region', { name: /Participantes na sala/ })
  await expect(grade).toContainText('Carlos Gomes')
  await expect(grade).toContainText('Ana Lima')
  await expect(grade).toContainText('Juliana Souza')
  await expect(grade).not.toContainText('Luana Prado')
  await conferir(page)
  await sair(page)

  // 2. Privacidade: outra UBS (Luana Prado, Caso D.S.R.) vê a tela de espera e nenhum dado de B.N.S.
  await entrarComo(page, LUANA, REMOTA_SALA)
  await expect(page.getByRole('heading', { level: 1, name: 'Sala de Telematriciamento' })).toBeVisible()
  await expect(page.getByText(/ainda vai abrir a discussão do seu Caso/)).toBeVisible()
  await expect(page.getByRole('main')).toContainText('D.S.R.')
  await expect(page.getByRole('main')).not.toContainText('B.N.S.')
  await expect(page.getByRole('main')).not.toContainText('UBS Santa Esperança')
  await conferir(page)
  await sair(page)

  // 3. Juliana Souza (participante do Caso B.N.S.) acessa a sala pela Agenda, confere grade, Informações e preenche o Registro.
  await entrarComo(page, CONTAS.profissionalUbs)
  await (await abrirMenu(page)).getByRole('link', { name: 'Agenda' }).click()
  const cartaoUbs = page.getByRole('article').filter({ hasText: 'Sala virtual da plataforma' })
  await cartaoUbs.getByRole('link', { name: /Acessar sala do telematriciamento do Caso B\.N\.S\./ }).click()

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Caso: B.N.S.')
  await expect(page.getByText('Ao vivo', { exact: true })).toBeVisible()
  const gradeUbs = page.getByRole('region', { name: /Participantes na sala/ })
  await expect(gradeUbs).toContainText('Carlos Gomes')
  await expect(gradeUbs).toContainText('CAPS Geral Norte')
  await expect(gradeUbs).toContainText('Juliana Souza')
  await expect(gradeUbs).toContainText('UBS Santa Esperança')

  // Controles simulados respondem com aria-pressed.
  const controles = page.getByRole('toolbar', { name: 'Controles simulados da chamada' })
  await expect(controles.getByRole('button', { name: /Áudio/ })).toHaveAttribute('aria-pressed', 'true')
  await controles.getByRole('button', { name: /Áudio/ }).click()
  await expect(controles.getByRole('button', { name: /Mudo/ })).toHaveAttribute('aria-pressed', 'false')
  await controles.getByRole('button', { name: /Mão/ }).click()
  await expect(controles.getByRole('button', { name: /Mão/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Chat' })).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByText('Não disponível no protótipo')).toBeVisible()

  // Painel "Informações" só do Caso em discussão: tema, protocolo, risco, pauta marcável e Documentos do caso.
  await page.getByRole('navigation', { name: 'Painéis da sala' }).getByRole('button', { name: 'Informações' }).click()
  const info = page.getByRole('region', { name: 'Informações do Caso em discussão' })
  await expect(info).toContainText(/MAT-\d{4}-0134/)
  await expect(info).toContainText('Alto')
  await expect(info).toContainText('genograma-bns.pdf')
  const primeiroObjetivo = info.getByRole('checkbox', { name: /Avaliar risco no puerpério/ })
  await primeiroObjetivo.click()
  await expect(primeiroObjetivo).toBeChecked()
  await expect(info).toContainText('1 de 3 itens marcados')
  await conferir(page)

  // Preenche o Registro do encontro obrigatório dentro da sala.
  await page
    .getByRole('navigation', { name: 'Painéis da sala' })
    .getByRole('button', { name: 'Registro do encontro / Encaminhamentos' })
    .click()
  const registro = page.getByRole('region', { name: 'Registro do encontro e encaminhamentos (obrigatório)' })
  await registro.getByLabel('Síntese da situação discutida no encontro').fill('Quadro depressivo no puerpério com privação de sono.')
  await registro.getByLabel('Principais consensos e definições da equipe').fill('Manejo conjunto entre eSF Ipê e CAPS Geral Norte.')
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('button', { name: 'Adicionar encaminhamento' }).click()
  await registro.getByLabel('Responsável').selectOption('COMPARTILHADA')
  await registro.getByLabel('Encaminhamento / ação pactuada').fill('Visita domiciliar conjunta e avaliação psiquiátrica.')
  await registro.getByLabel('Prazo').fill(hoje())
  await registro.getByRole('group', { name: /compartilhado\/validado com o usuário/ }).getByRole('radio', { name: 'Sim' }).click()
  await registro.getByRole('checkbox', { name: 'Usuário' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('group', { name: /O usuário participou/ }).getByRole('radio', { name: 'Sim' }).click()
  await registro.getByRole('checkbox', { name: 'Participação síncrona (na sala)' }).click()
  await registro.getByLabel('Principais contribuições do usuário').fill('Relatou alívio e concordou com as visitas conjuntas.')
  await registro.getByRole('group', { name: /pactuação de condutas/ }).getByRole('radio', { name: 'Sim' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('button', { name: 'Avançar' }).click()
  await registro.getByRole('radio', { name: 'Sim, vamos construir o PTS.' }).click()
  await registro.getByRole('radio', { name: 'Sim', exact: true }).click()
  await registro.getByRole('button', { name: 'Salvar rascunho' }).click()
  await expect(registro.getByText(/Rascunho salvo às/)).toBeVisible()
  await conferir(page)
  await sair(page)

  // 4. Matriciadora da composição (Ana Lima) entra na sala, encerra o Caso e continua na sala.
  await entrarComo(page, CONTAS.matriciador, REMOTA_SALA)
  const registroEquipe = page.getByRole('region', { name: 'Registro do encontro e encaminhamentos (obrigatório)' })
  await registroEquipe.getByRole('navigation', { name: 'Seções do Registro do encontro' }).getByRole('button', { name: /Encerramento do encontro/ }).click()
  await registroEquipe.getByRole('button', { name: 'Encerrar e registrar encontro' }).click()
  await page.getByRole('alertdialog', { name: 'Encerrar o Caso?' }).getByRole('button', { name: 'Encerrar Caso' }).click()
  const modalPts = page.getByRole('alertdialog', { name: 'Caso encerrado na Reunião' })
  await expect(modalPts).toBeVisible()
  await modalPts.getByRole('button', { name: 'Preencher depois' }).click()

  await expect(page.getByRole('status').filter({ hasText: 'Os participantes da UBS deixaram a sala' })).toBeVisible()
  await expect(page.getByRole('region', { name: /Participantes na sala/ })).not.toContainText('Juliana Souza')
  await expect(page.getByRole('region', { name: 'Pauta da Reunião na sala' })).toContainText('Encerrado')
  await conferir(page)
  await sair(page)

  // 5. Juliana Souza vê "A chamada foi encerrada" e pode ler o Registro ou sair para a Agenda.
  await entrarComo(page, CONTAS.profissionalUbs, REMOTA_SALA)
  await expect(page.getByRole('heading', { level: 1, name: 'A chamada foi encerrada' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ler o Registro do encontro' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sair da sala (ir para a Agenda)' })).toBeVisible()
  await conferir(page)
})
