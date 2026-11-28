import { describe, expect, it } from 'vitest'
import type { Servico } from '@/servico'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

/**
 * Dados de demonstração: Reunião presencial do CAPS Geral Norte, hoje (16/04/2026) às 14h, AGENDADA,
 * com Carlos Gomes (Profissional de Referência) e Ana Lima (composição), e dois Casos da UBS Santa
 * Esperança: Mateus às 14h (eSF Ipê) e Lúcia às 15h (eSF Jacarandá).
 */
const REUNIAO = 'reuniao-presencial-mateus'
const MATEUS = 'caso-reuniao-mateus'
const LUCIA = 'caso-reuniao-lucia'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora da composição
const TIAGO = 'tiago.rocha@exemplo.org' // Matriciador do CAPS Geral Norte, fora da composição
const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê (Caso do Mateus)
const RENATO = 'renato.farias@exemplo.org' // UBS Santa Esperança, eSF Jacarandá (Caso da Lúcia)
const HELENA = 'helena.vasconcelos@exemplo.org' // Profissional de Referência de outra Equipe
const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS
const MARTA = 'marta.ribeiro@exemplo.org' // Administradora do sistema

function iniciar(servico: Servico, email = CARLOS) {
  const resultado = servico.reuniao.iniciar(entrarComo(servico, email), REUNIAO)
  if (!resultado.ok) throw new Error(resultado.erro.mensagem)
  return resultado.dados
}

function andamento(servico: Servico, email = CARLOS) {
  const resultado = servico.reuniao.andamentoDaReuniao(entrarComo(servico, email), REUNIAO)
  if (!resultado.ok) throw new Error(resultado.erro.mensagem)
  return resultado.dados
}

function preencherEEncerrarCaso(servico: Servico, casoId: string) {
  const carlos = entrarComo(servico, CARLOS)
  const aberta = servico.reuniao.abrirDiscussao(carlos, { reuniaoId: REUNIAO, casoId })
  if (!aberta.ok) throw new Error(aberta.erro.mensagem)
  const salvo = servico.registro.salvarRascunho(carlos, {
    casoId,
    secoes: {
      discussao: { sintese: 'Síntese da discussão.', consensos: 'Consensos definidos pela Equipe.' },
      encaminhamentos: {
        itens: [{ responsavel: 'APS', acao: 'Acompanhamento quinzenal na UBS.', prazo: '2026-04-30' }],
        compartilhadoComUsuario: 'SIM',
        validacao: { usuario: true, familia: false, outro: null },
      },
      participacao: {
        participou: 'SIM',
        formas: ['SINCRONA'],
        contribuicoes: 'Usuário concorda com o cuidado proposto.',
        pactuacao: 'SIM',
        observacoes: '',
      },
      encerramento: { construirPts: 'NAO', novoMatriciamento: 'NAO' },
    },
  })
  if (!salvo.ok) throw new Error(salvo.erro.mensagem)
  const encerrado = servico.reuniao.encerrarCaso(carlos, { reuniaoId: REUNIAO, casoId })
  if (!encerrado.ok) throw new Error(encerrado.erro.mensagem)
}

describe('marcar Caso como "não discutido" (US 124)', () => {
  it('a Equipe da Reunião marca como não discutido um Caso aguardando, que volta a EM_ANALISE e pode ser agendado em outra Reunião', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)

    const resultado = servico.reuniao.marcarNaoDiscutido(entrarComo(servico, ANA), { reuniaoId: REUNIAO, casoId: LUCIA })

    expect(resultado.ok).toBe(true)
    const dados = andamento(servico)
    expect(dados.reuniao.casos.find((c) => c.casoId === LUCIA)).toMatchObject({
      situacao: 'NAO_DISCUTIDO',
      rotuloDaSituacao: 'Não discutido',
      inicioReal: null,
      fimReal: null,
    })
    expect(dados.acoesDosCasos[LUCIA].abrir).toMatchObject({ disponivel: false })
    expect(dados.acoesDosCasos[LUCIA].marcarNaoDiscutido).toMatchObject({ disponivel: false })

    // O Caso voltou a EM_ANALISE e não aparece mais como agendado nesta Reunião.
    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), LUCIA)).toMatchObject({
      ok: true,
      dados: { estado: 'EM_ANALISE', aba: 'EM_ANALISE' },
    })
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, RENATO), LUCIA)).toEqual({ ok: true, dados: null })

    // E pode ser agendado em outra Reunião, passando a apontar para a nova.
    const reagendada = servico.reuniao.agendarNovaReuniao(entrarComo(servico, CARLOS), {
      casoId: LUCIA,
      modalidade: 'PRESENCIAL',
      local: 'Sala do CAPS Geral Norte',
      data: '2026-04-22',
      inicio: '09:00',
      composicao: ['conta-tiago-rocha'],
      caso: {
        horario: '09:00',
        duracaoEmMinutos: 45,
        participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
        objetivos: 'Retomar a discussão que não coube na Reunião anterior.',
      },
    })
    expect(reagendada.ok).toBe(true)
    if (!reagendada.ok) return
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, RENATO), LUCIA)).toMatchObject({
      ok: true,
      dados: { reuniaoId: reagendada.dados.reuniaoId, data: '2026-04-22', estado: 'AGENDADA' },
    })
  })

  it('antes de iniciar a Reunião, não marca Caso como não discutido', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.marcarNaoDiscutido(entrarComo(servico, CARLOS), { reuniaoId: REUNIAO, casoId: LUCIA })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
    expect(andamento(servico).acoesDosCasos[LUCIA].marcarNaoDiscutido).toMatchObject({ disponivel: false })
  })

  it('Caso em discussão ou já encerrado não pode ser marcado como não discutido', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)
    servico.reuniao.abrirDiscussao(entrarComo(servico, CARLOS), { reuniaoId: REUNIAO, casoId: MATEUS })

    expect(servico.reuniao.marcarNaoDiscutido(entrarComo(servico, CARLOS), { reuniaoId: REUNIAO, casoId: MATEUS })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
    expect(andamento(servico).acoesDosCasos[MATEUS].marcarNaoDiscutido).toMatchObject({ disponivel: false })
  })

  it.each([
    ['o Matriciador fora da composição', TIAGO],
    ['a Profissional da UBS', JULIANA],
    ['a Profissional de Referência de outra Equipe', HELENA],
    ['o Coordenador da RAPS', PAULO],
    ['a Administradora do sistema', MARTA],
  ])('%s não marca Caso como não discutido', (_quem, email) => {
    const servico = criarServicoDeTeste()
    iniciar(servico)

    expect(servico.reuniao.marcarNaoDiscutido(entrarComo(servico, email), { reuniaoId: REUNIAO, casoId: LUCIA })).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

describe('Ata da Reunião (US 125, 127, 129)', () => {
  it('antes de iniciar a Reunião, a Ata ainda não existe e não pode ser salva', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.ataDaReuniao(entrarComo(servico, CARLOS), REUNIAO)).toEqual({ ok: true, dados: null })
    expect(
      servico.reuniao.salvarAta(entrarComo(servico, CARLOS), {
        reuniaoId: REUNIAO,
        presentes: ['conta-carlos-gomes'],
        textoGeral: 'Rascunho antes da hora.',
      }),
    ).toMatchObject({ ok: false, erro: { codigo: 'ATA_SO_PARA_LEITURA' } })
  })

  it('em andamento, traz início real e listas de Casos discutidos (com horários reais) e não discutidos gerados pelo sistema', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico = criarServicoDeTeste({ armazenamento, agora: new Date('2026-04-16T14:05:00-03:00') })
    iniciar(servico)

    const aberto = criarServicoDeTeste({ armazenamento, agora: new Date('2026-04-16T14:10:00-03:00') })
    const carlos = entrarComo(aberto, CARLOS)
    aberto.reuniao.abrirDiscussao(carlos, { reuniaoId: REUNIAO, casoId: MATEUS })
    aberto.registro.salvarRascunho(carlos, {
      casoId: MATEUS,
      secoes: {
        discussao: { sintese: 'Síntese.', consensos: 'Consensos.' },
        encaminhamentos: {
          itens: [{ responsavel: 'APS', acao: 'Ação pactuada.', prazo: '2026-04-30' }],
          compartilhadoComUsuario: 'NAO',
          validacao: { usuario: false, familia: false, outro: null },
        },
        participacao: { participou: 'NAO', formas: ['NAO_SE_APLICA'], contribuicoes: 'Não participou.', pactuacao: 'NAO', observacoes: '' },
        encerramento: { construirPts: 'NAO', novoMatriciamento: 'NAO' },
      },
    })

    const fechado = criarServicoDeTeste({ armazenamento, agora: new Date('2026-04-16T14:55:00-03:00') })
    const carlosFechado = entrarComo(fechado, CARLOS)
    fechado.reuniao.encerrarCaso(carlosFechado, { reuniaoId: REUNIAO, casoId: MATEUS })
    fechado.reuniao.marcarNaoDiscutido(carlosFechado, { reuniaoId: REUNIAO, casoId: LUCIA })

    const ata = fechado.reuniao.ataDaReuniao(carlosFechado, REUNIAO)
    expect(ata).toMatchObject({
      ok: true,
      dados: {
        reuniaoId: REUNIAO,
        estadoDaReuniao: 'EM_ANDAMENTO',
        inicioReal: '2026-04-16T17:05:00.000Z',
        fimReal: null,
        editavel: true,
        equipeDaReuniao: [
          { contaId: 'conta-carlos-gomes', nome: 'Carlos Gomes' },
          { contaId: 'conta-ana-lima', nome: 'Ana Lima' },
        ],
        casosDiscutidos: [
          {
            casoId: MATEUS,
            protocolo: 'MAT-2026-0139',
            inicioReal: '2026-04-16T17:10:00.000Z',
            fimReal: '2026-04-16T17:55:00.000Z',
          },
        ],
        casosNaoDiscutidos: [{ casoId: LUCIA, protocolo: 'MAT-2026-0140' }],
        casosPendentes: [],
      },
    })
  })

  it('a Equipe da Reunião salva rascunho da Ata com presentes e texto geral, com carimbo da última alteração', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)

    const rascunho = servico.reuniao.salvarAta(entrarComo(servico, ANA), {
      reuniaoId: REUNIAO,
      presentes: ['conta-carlos-gomes', 'conta-ana-lima'],
      textoGeral: 'Reunião conduzida com foco na organização do fluxo de crises de pânico.',
    })

    expect(rascunho).toMatchObject({
      ok: true,
      dados: {
        presentes: [
          { contaId: 'conta-carlos-gomes', nome: 'Carlos Gomes' },
          { contaId: 'conta-ana-lima', nome: 'Ana Lima' },
        ],
        textoGeral: 'Reunião conduzida com foco na organização do fluxo de crises de pânico.',
        pendencias: {},
        ultimaAlteracao: { por: 'Ana Lima', em: '2026-04-16T13:00:00.000Z' },
      },
    })
  })

  it('rascunho aceita campos vazios (mantendo pendências), mas recusa texto acima de 1.000 caracteres ou pessoa fora da Equipe da Reunião', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)
    const carlos = entrarComo(servico, CARLOS)

    const vazio = servico.reuniao.salvarAta(carlos, { reuniaoId: REUNIAO, presentes: [], textoGeral: '' })
    expect(vazio).toMatchObject({
      ok: true,
      dados: { pendencias: { presentes: expect.any(String), textoGeral: expect.any(String) } },
    })

    expect(
      servico.reuniao.salvarAta(carlos, {
        reuniaoId: REUNIAO,
        presentes: ['conta-tiago-rocha'],
        textoGeral: 'a'.repeat(1001),
      }),
    ).toMatchObject({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        campos: { presentes: expect.any(String), textoGeral: expect.any(String) },
      },
    })
  })

  it('visibilidade da Ata: Equipe da Reunião e Coordenador da RAPS leem; UBS, fora da composição e Administrador não acessam', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)
    preencherEEncerrarCaso(servico, MATEUS)
    servico.reuniao.salvarAta(entrarComo(servico, CARLOS), {
      reuniaoId: REUNIAO,
      presentes: ['conta-carlos-gomes'],
      textoGeral: 'Texto geral da Ata.',
    })

    // Equipe da Reunião lê e edita; Coordenador lê só para leitura.
    expect(servico.reuniao.ataDaReuniao(entrarComo(servico, ANA), REUNIAO)).toMatchObject({ ok: true, dados: { editavel: true } })
    expect(servico.reuniao.ataDaReuniao(entrarComo(servico, PAULO), REUNIAO)).toMatchObject({
      ok: true,
      dados: { editavel: false, textoGeral: 'Texto geral da Ata.' },
    })
    expect(
      servico.reuniao.salvarAta(entrarComo(servico, PAULO), {
        reuniaoId: REUNIAO,
        presentes: ['conta-carlos-gomes'],
        textoGeral: 'Tentativa do Coordenador.',
      }),
    ).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })

    // Profissional da UBS, Matriciador fora da composição, outra Equipe e Administrador não acessam a Ata.
    for (const email of [JULIANA, RENATO, TIAGO, HELENA, MARTA]) {
      expect(servico.reuniao.ataDaReuniao(entrarComo(servico, email), REUNIAO)).toMatchObject({
        ok: false,
        erro: { codigo: 'SEM_PERMISSAO' },
      })
      expect(
        servico.reuniao.salvarAta(entrarComo(servico, email), {
          reuniaoId: REUNIAO,
          presentes: ['conta-carlos-gomes'],
          textoGeral: 'Sem permissão.',
        }),
      ).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
    }

    // A Profissional da UBS continua lendo o Registro do seu Caso (US 127).
    expect(servico.registro.registroDoCaso(entrarComo(servico, JULIANA), MATEUS)).toMatchObject({
      ok: true,
      dados: { casoId: MATEUS, editavel: false },
    })
  })
})

describe('encerrar a Reunião (US 126, 128, 129)', () => {
  it('recusa encerrar enquanto houver Caso aguardando ou em discussão', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)
    const carlos = entrarComo(servico, CARLOS)
    servico.reuniao.salvarAta(carlos, {
      reuniaoId: REUNIAO,
      presentes: ['conta-carlos-gomes'],
      textoGeral: 'Texto geral preenchido.',
    })

    expect(servico.reuniao.encerrarReuniao(carlos, REUNIAO)).toMatchObject({
      ok: false,
      erro: { codigo: 'CASOS_PENDENTES_NA_REUNIAO' },
    })
    expect(andamento(servico).encerrar).toMatchObject({ disponivel: false })

    // Mesmo abrindo um Caso e marcando o outro como não discutido, o em discussão ainda impede.
    servico.reuniao.abrirDiscussao(carlos, { reuniaoId: REUNIAO, casoId: MATEUS })
    servico.reuniao.marcarNaoDiscutido(carlos, { reuniaoId: REUNIAO, casoId: LUCIA })
    expect(servico.reuniao.encerrarReuniao(carlos, REUNIAO)).toMatchObject({
      ok: false,
      erro: { codigo: 'CASOS_PENDENTES_NA_REUNIAO' },
    })
  })

  it('recusa encerrar se a Ata estiver sem presentes ou sem texto geral', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)
    const carlos = entrarComo(servico, CARLOS)
    preencherEEncerrarCaso(servico, MATEUS)
    servico.reuniao.marcarNaoDiscutido(carlos, { reuniaoId: REUNIAO, casoId: LUCIA })

    expect(servico.reuniao.encerrarReuniao(carlos, REUNIAO)).toMatchObject({
      ok: false,
      erro: { codigo: 'ATA_INCOMPLETA', campos: { presentes: expect.any(String), textoGeral: expect.any(String) } },
    })

    // Só presentes, sem texto geral: continua recusando.
    servico.reuniao.salvarAta(carlos, { reuniaoId: REUNIAO, presentes: ['conta-carlos-gomes'], textoGeral: '   ' })
    expect(servico.reuniao.encerrarReuniao(carlos, REUNIAO)).toMatchObject({
      ok: false,
      erro: { codigo: 'ATA_INCOMPLETA', campos: { textoGeral: expect.any(String) } },
    })

    // Só texto geral, sem presentes: continua recusando.
    servico.reuniao.salvarAta(carlos, { reuniaoId: REUNIAO, presentes: [], textoGeral: 'Texto preenchido.' })
    expect(servico.reuniao.encerrarReuniao(carlos, REUNIAO)).toMatchObject({
      ok: false,
      erro: { codigo: 'ATA_INCOMPLETA', campos: { presentes: expect.any(String) } },
    })
  })

  it('encerra a Reunião quando todos os Casos estão resolvidos e a Ata está completa: REALIZADA, fim real e Ata só para leitura', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico = criarServicoDeTeste({ armazenamento, agora: new Date('2026-04-16T14:00:00-03:00') })
    iniciar(servico)
    preencherEEncerrarCaso(servico, MATEUS)
    servico.reuniao.marcarNaoDiscutido(entrarComo(servico, CARLOS), { reuniaoId: REUNIAO, casoId: LUCIA })
    servico.reuniao.salvarAta(entrarComo(servico, ANA), {
      reuniaoId: REUNIAO,
      presentes: ['conta-carlos-gomes', 'conta-ana-lima'],
      textoGeral: 'Discutido o Caso M.S. com encaminhamento pactuado; L.F.M. remarcado para próximo encontro.',
    })

    expect(andamento(servico).encerrar).toEqual({ disponivel: true })

    const noFim = criarServicoDeTeste({ armazenamento, agora: new Date('2026-04-16T15:20:00-03:00') })
    const encerrada = noFim.reuniao.encerrarReuniao(entrarComo(noFim, ANA), REUNIAO)

    expect(encerrada).toMatchObject({
      ok: true,
      dados: {
        reuniao: {
          estado: 'REALIZADA',
          rotuloDoEstado: 'Realizada',
          inicioReal: '2026-04-16T17:00:00.000Z',
          fimReal: '2026-04-16T18:20:00.000Z',
        },
        encerrar: { disponivel: false },
      },
    })

    // Ata agora é só para leitura e não aceita novas alterações nem novo encerramento (US 129).
    const carlos = entrarComo(noFim, CARLOS)
    expect(noFim.reuniao.ataDaReuniao(carlos, REUNIAO)).toMatchObject({
      ok: true,
      dados: { estadoDaReuniao: 'REALIZADA', fimReal: '2026-04-16T18:20:00.000Z', editavel: false },
    })
    expect(
      noFim.reuniao.salvarAta(carlos, {
        reuniaoId: REUNIAO,
        presentes: ['conta-carlos-gomes'],
        textoGeral: 'Tentativa após encerramento.',
      }),
    ).toMatchObject({ ok: false, erro: { codigo: 'ATA_SO_PARA_LEITURA' } })
    expect(noFim.reuniao.encerrarReuniao(carlos, REUNIAO)).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
  })
})

describe('dados de demonstração da Reunião realizada e Ata (US 145)', () => {
  it('há uma Reunião REALIZADA com Ata só para leitura, um Caso discutido (com Registro) e um não discutido de volta em Análise', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)
    const paulo = entrarComo(servico, PAULO)
    const juliana = entrarComo(servico, JULIANA)

    expect(servico.reuniao.ataDaReuniao(carlos, 'reuniao-realizada-claudia')).toMatchObject({
      ok: true,
      dados: {
        estadoDaReuniao: 'REALIZADA',
        editavel: false,
        presentes: [{ nome: 'Carlos Gomes' }, { nome: 'Ana Lima' }],
        casosDiscutidos: [{ casoId: 'caso-discutido-claudia', protocolo: 'MAT-2026-0137' }],
        casosNaoDiscutidos: [{ casoId: 'caso-nao-discutido-edson', protocolo: 'MAT-2026-0138' }],
      },
    })
    expect(servico.reuniao.ataDaReuniao(paulo, 'reuniao-realizada-claudia')).toMatchObject({
      ok: true,
      dados: { estadoDaReuniao: 'REALIZADA', editavel: false },
    })
    // A UBS lê o Registro do seu Caso encerrado, mas não a Ata da Reunião.
    expect(servico.registro.registroDoCaso(juliana, 'caso-discutido-claudia')).toMatchObject({
      ok: true,
      dados: { situacaoDoCaso: 'ENCERRADO', editavel: false },
    })
    expect(servico.reuniao.ataDaReuniao(juliana, 'reuniao-realizada-claudia')).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    // O Caso não discutido voltou a EM_ANALISE e está pronto para novo agendamento.
    expect(servico.analise.abrirCaso(carlos, 'caso-nao-discutido-edson')).toMatchObject({
      ok: true,
      dados: { estado: 'EM_ANALISE', aba: 'EM_ANALISE' },
    })
  })
})
