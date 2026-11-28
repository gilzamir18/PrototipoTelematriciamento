import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora do CAPS Geral Norte
const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê

/** Enviado ao CAPS Geral Norte pela UBS Santa Esperança; ainda não aberto pela Equipe. */
const RAIMUNDA = 'caso-enviado-raimunda'

const PERGUNTA = 'A usuária já fez algum tratamento psiquiátrico antes? Com quais medicações?'

type Servico = ReturnType<typeof criarServicoDeTeste>

function emAnalise(servico: Servico) {
  const aberto = servico.analise.abrirCaso(entrarComo(servico, CARLOS), RAIMUNDA)
  if (!aberto.ok) throw new Error(aberto.erro.mensagem)
}

describe('Solicitar informações adicionais', () => {
  it.each([
    ['a Profissional de Referência', CARLOS, 'Carlos Gomes'],
    ['a Matriciadora', ANA, 'Ana Lima'],
  ])('%s pergunta à UBS, e o Caso passa a aguardar a resposta', (_quem, email, nome) => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)

    const pedido = servico.analise.solicitarInformacoes(entrarComo(servico, email), { casoId: RAIMUNDA, pergunta: PERGUNTA })

    expect(pedido).toMatchObject({
      ok: true,
      dados: {
        estado: 'AGUARDANDO_INFORMACOES',
        rotuloDoEstado: 'Aguardando a UBS',
        aba: 'EM_ANALISE',
        pedidosDeInformacoes: [{ pergunta: PERGUNTA, perguntadoPor: nome, perguntadoEm: '2026-04-16T13:00:00.000Z', resposta: null }],
      },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), RAIMUNDA)).toMatchObject({
      ok: true,
      dados: {
        estado: 'AGUARDANDO_INFORMACOES',
        rotuloDoEstado: 'Aguardando sua resposta',
        proximaAcao: 'Responder ao pedido de informações da Equipe',
        pedidosDeInformacoes: [{ pergunta: PERGUNTA, perguntadoPor: nome, resposta: null }],
      },
    })
  })
})

describe('Solicitar informações: recusas', () => {
  it.each([
    ['vazia', ''],
    ['só com espaços', '   '],
    ['com mais de 1.000 caracteres', 'x'.repeat(1001)],
  ])('a pergunta %s é recusada, e o Caso continua em análise', (_como, pergunta) => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)

    expect(servico.analise.solicitarInformacoes(entrarComo(servico, CARLOS), { casoId: RAIMUNDA, pergunta })).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { pergunta: expect.any(String) } },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), RAIMUNDA)).toMatchObject({
      dados: { estado: 'EM_ANALISE', pedidosDeInformacoes: [] },
    })
  })

  it('o Caso ainda não aberto pela Equipe não recebe pergunta', () => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.solicitarInformacoes(entrarComo(servico, CARLOS), { casoId: RAIMUNDA, pergunta: PERGUNTA })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
  })

  it('o Caso que já aguarda a UBS não recebe outra pergunta', () => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)
    servico.analise.solicitarInformacoes(entrarComo(servico, CARLOS), { casoId: RAIMUNDA, pergunta: PERGUNTA })

    expect(
      servico.analise.solicitarInformacoes(entrarComo(servico, ANA), { casoId: RAIMUNDA, pergunta: 'Outra pergunta?' }),
    ).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA' } })
  })

  it.each([
    ['a Profissional de Referência de outra Equipe', 'helena.vasconcelos@exemplo.org'],
    ['um Matriciador de outra Equipe', 'isabela.castro@exemplo.org'],
    ['a Profissional da UBS do Caso', JULIANA],
    ['o Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['o Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não pergunta, e o Caso continua em análise', (_quem, email) => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)

    expect(servico.analise.solicitarInformacoes(entrarComo(servico, email), { casoId: RAIMUNDA, pergunta: PERGUNTA })).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), RAIMUNDA)).toMatchObject({ dados: { estado: 'EM_ANALISE' } })
  })

  it('o Matriciador removido da Equipe perde a sessão e não pergunta', () => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)
    const sessaoDoTiago = entrarComo(servico, 'tiago.rocha@exemplo.org')
    servico.equipe.removerMatriciador(entrarComo(servico, CARLOS), 'conta-tiago-rocha')

    expect(servico.analise.solicitarInformacoes(sessaoDoTiago, { casoId: RAIMUNDA, pergunta: PERGUNTA })).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })
})

const RESPOSTA = 'Fez acompanhamento no CAPS em 2019, com sertralina 50 mg por um ano.'

function aguardandoAUbs(servico: Servico) {
  emAnalise(servico)
  const pedido = servico.analise.solicitarInformacoes(entrarComo(servico, ANA), { casoId: RAIMUNDA, pergunta: PERGUNTA })
  if (!pedido.ok) throw new Error(pedido.erro.mensagem)
}

describe('Resposta da UBS', () => {
  it.each([
    ['a Profissional da UBS que fez a Solicitação', JULIANA, 'Juliana Souza'],
    ['um Profissional da UBS de outra eSF da mesma UBS', 'renato.farias@exemplo.org', 'Renato Farias'],
  ])('%s responde, e o Caso volta à Análise da Equipe', (_quem, email, nome) => {
    const servico = criarServicoDeTeste()
    aguardandoAUbs(servico)

    const respondido = servico.caso.responderInformacoes(entrarComo(servico, email), { casoId: RAIMUNDA, resposta: RESPOSTA })

    expect(respondido).toMatchObject({
      ok: true,
      dados: {
        estado: 'EM_ANALISE',
        rotuloDoEstado: 'Em análise',
        pedidosDeInformacoes: [
          { pergunta: PERGUNTA, perguntadoPor: 'Ana Lima', resposta: { texto: RESPOSTA, por: nome, em: '2026-04-16T13:00:00.000Z' } },
        ],
      },
    })
    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), RAIMUNDA)).toMatchObject({
      ok: true,
      dados: {
        estado: 'EM_ANALISE',
        rotuloDoEstado: 'Em análise',
        passouParaAnalise: false,
        pedidosDeInformacoes: [{ pergunta: PERGUNTA, resposta: { texto: RESPOSTA, por: nome } }],
        acoes: { SOLICITAR_INFORMACOES: { disponivel: true } },
      },
    })
  })
})

describe('Resposta da UBS: recusas', () => {
  it.each([
    ['vazia', ''],
    ['só com espaços', '  \n '],
    ['com mais de 1.000 caracteres', 'x'.repeat(1001)],
  ])('a resposta %s é recusada, e o Caso continua aguardando a UBS', (_como, resposta) => {
    const servico = criarServicoDeTeste()
    aguardandoAUbs(servico)

    expect(servico.caso.responderInformacoes(entrarComo(servico, JULIANA), { casoId: RAIMUNDA, resposta })).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { resposta: expect.any(String) } },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), RAIMUNDA)).toMatchObject({
      dados: { estado: 'AGUARDANDO_INFORMACOES', pedidosDeInformacoes: [{ resposta: null }] },
    })
  })

  it('sem pedido de informações em aberto, não há o que responder', () => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)

    expect(servico.caso.responderInformacoes(entrarComo(servico, JULIANA), { casoId: RAIMUNDA, resposta: RESPOSTA })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
  })

  it.each([
    ['um Profissional de outra UBS', 'luana.prado@exemplo.org'],
    ['a Profissional de Referência que perguntou', CARLOS],
    ['a Matriciadora', ANA],
    ['o Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['o Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('só a UBS do Caso responde: %s não', (_quem, email) => {
    const servico = criarServicoDeTeste()
    aguardandoAUbs(servico)

    expect(servico.caso.responderInformacoes(entrarComo(servico, email), { casoId: RAIMUNDA, resposta: RESPOSTA })).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), RAIMUNDA)).toMatchObject({
      dados: { estado: 'AGUARDANDO_INFORMACOES' },
    })
  })

  it('a Conta inativada perde a sessão e não responde', () => {
    const servico = criarServicoDeTeste()
    aguardandoAUbs(servico)
    const sessaoDaJuliana = entrarComo(servico, JULIANA)
    servico.contas.inativar(entrarComo(servico, 'marta.ribeiro@exemplo.org'), 'conta-juliana-souza', { motivo: 'Licença.' })

    expect(servico.caso.responderInformacoes(sessaoDaJuliana, { casoId: RAIMUNDA, resposta: RESPOSTA })).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })
})

describe('histórico dos pedidos de informações', () => {
  it('cada pergunta e cada resposta fica no Caso, e a Equipe pode perguntar de novo depois da resposta', () => {
    const servico = criarServicoDeTeste()
    aguardandoAUbs(servico)
    servico.caso.responderInformacoes(entrarComo(servico, JULIANA), { casoId: RAIMUNDA, resposta: RESPOSTA })

    servico.analise.solicitarInformacoes(entrarComo(servico, CARLOS), { casoId: RAIMUNDA, pergunta: 'E a família, acompanhou?' })
    const daUbs = servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), RAIMUNDA)

    expect(daUbs).toMatchObject({
      ok: true,
      dados: {
        estado: 'AGUARDANDO_INFORMACOES',
        pedidosDeInformacoes: [
          { pergunta: PERGUNTA, perguntadoPor: 'Ana Lima', resposta: { texto: RESPOSTA, por: 'Juliana Souza' } },
          { pergunta: 'E a família, acompanhou?', perguntadoPor: 'Carlos Gomes', resposta: null },
        ],
      },
    })
  })
})

describe('enquanto o Caso aguarda a UBS', () => {
  it('as ações da Análise ficam indisponíveis para a Equipe, com a explicação', () => {
    const servico = criarServicoDeTeste()
    aguardandoAUbs(servico)

    const motivo = 'O Caso aguarda a resposta da UBS ao pedido de informações.'
    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), RAIMUNDA)).toMatchObject({
      ok: true,
      dados: {
        acoes: {
          CLASSIFICAR: { disponivel: false, motivo },
          SOLICITAR_INFORMACOES: { disponivel: false, motivo },
          AGENDAR: { disponivel: false, motivo },
          DEVOLVER: { disponivel: false, motivo },
        },
      },
    })
  })
})

describe('dados de demonstração', () => {
  const FRANCISCA = 'caso-aguardando-francisca'

  it('o Caso "Aguardando sua resposta" da UBS Santa Esperança traz a pergunta do CAPS Geral Norte, ainda sem resposta', () => {
    const servico = criarServicoDeTeste()

    const daUbs = servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), FRANCISCA)

    expect(daUbs).toMatchObject({
      ok: true,
      dados: {
        estado: 'AGUARDANDO_INFORMACOES',
        rotuloDoEstado: 'Aguardando sua resposta',
        pedidosDeInformacoes: [
          { pergunta: expect.stringMatching(/\S/), perguntadoPor: 'Carlos Gomes', perguntadoEm: '2026-04-08T13:00:00.000Z', resposta: null },
        ],
      },
    })
  })

  it('a UBS responde à pergunta de demonstração, e o Caso volta à Análise do CAPS Geral Norte', () => {
    const servico = criarServicoDeTeste()

    servico.caso.responderInformacoes(entrarComo(servico, JULIANA), { casoId: FRANCISCA, resposta: RESPOSTA })

    expect(servico.analise.abrirCaso(entrarComo(servico, ANA), FRANCISCA)).toMatchObject({
      ok: true,
      dados: { estado: 'EM_ANALISE', pedidosDeInformacoes: [{ perguntadoPor: 'Carlos Gomes', resposta: { texto: RESPOSTA } }] },
    })
  })
})
