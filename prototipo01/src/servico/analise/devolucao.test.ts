import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const LUANA = 'luana.prado@exemplo.org' // UBS Centro

/** Em análise no CAPS Geral Norte, enviado pela UBS Centro. */
const JOSE = 'caso-em-analise-jose'

const ORIENTACOES =
  'A eSF pode conduzir o Caso: manter o acompanhamento mensal, reavaliar a dor com a fisioterapia e oferecer o grupo de convivência.'

describe('Devolução à UBS com orientações', () => {
  it('o Profissional de Referência conclui o Caso em análise sem Reunião, e a UBS lê as orientações', () => {
    const servico = criarServicoDeTeste()

    const devolvido = servico.analise.devolver(entrarComo(servico, CARLOS), { casoId: JOSE, orientacoes: ORIENTACOES })

    expect(devolvido).toMatchObject({
      ok: true,
      dados: { estado: 'CONCLUIDO', motivoDaConclusao: 'DEVOLVIDO', rotuloDoEstado: 'Devolvida', aba: 'CONCLUIDAS' },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, LUANA), JOSE)).toMatchObject({
      ok: true,
      dados: {
        estado: 'CONCLUIDO',
        rotuloDoEstado: 'Devolvida',
        proximaAcao: 'Seguir as orientações da Equipe',
        devolucao: { orientacoes: ORIENTACOES, por: 'Carlos Gomes', em: '2026-04-16T13:00:00.000Z' },
      },
    })
  })

  it.each([
    ['vazias', ''],
    ['só com espaços', '   \n  '],
  ])('orientações %s: a Devolução é recusada, e o Caso continua em análise', (_como, orientacoes) => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.devolver(entrarComo(servico, CARLOS), { casoId: JOSE, orientacoes })).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { orientacoes: expect.any(String) } },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, LUANA), JOSE)).toMatchObject({
      dados: { estado: 'EM_ANALISE', devolucao: null },
    })
  })

  it('as orientações têm até 1.000 caracteres, como os textos da Solicitação', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, CARLOS)

    expect(servico.analise.devolver(sessao, { casoId: JOSE, orientacoes: 'a'.repeat(1001) })).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { orientacoes: 'As orientações podem ter até 1.000 caracteres.' } },
    })
    expect(servico.analise.devolver(sessao, { casoId: JOSE, orientacoes: 'a'.repeat(1000) })).toMatchObject({ ok: true })
  })
})

describe('só o Profissional de Referência da Equipe devolve', () => {
  it.each([
    ['a Matriciadora da própria Equipe', 'ana.lima@exemplo.org'],
    ['a Profissional de Referência de outra Equipe', 'helena.vasconcelos@exemplo.org'],
    ['a Profissional da UBS do Caso', LUANA],
    ['o Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
  ])('%s não devolve, e o Caso continua em análise', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.devolver(entrarComo(servico, email), { casoId: JOSE, orientacoes: ORIENTACOES })).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, LUANA), JOSE)).toMatchObject({
      dados: { estado: 'EM_ANALISE', devolucao: null },
    })
  })
})

describe('só o Caso em análise é devolvido', () => {
  it('a Solicitação recebida, ainda não aberta pela Equipe, não é devolvida', () => {
    const servico = criarServicoDeTeste()

    expect(
      servico.analise.devolver(entrarComo(servico, CARLOS), { casoId: 'caso-recebido-mirela', orientacoes: ORIENTACOES }),
    ).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA' } })
  })

  it('o Caso já devolvido não é devolvido de novo, e as primeiras orientações ficam', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, CARLOS)
    servico.analise.devolver(sessao, { casoId: JOSE, orientacoes: ORIENTACOES })

    expect(servico.analise.devolver(sessao, { casoId: JOSE, orientacoes: 'Outras orientações.' })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, LUANA), JOSE)).toMatchObject({
      dados: { devolucao: { orientacoes: ORIENTACOES } },
    })
  })
})

describe('depois da Devolução', () => {
  it('o Caso sai de "Em análise" e entra em "Concluídas" da Gestão do matriciamento, como Devolvida', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, CARLOS)

    servico.analise.devolver(sessao, { casoId: JOSE, orientacoes: ORIENTACOES })

    const concluidas = servico.analise.gestaoDoMatriciamento(sessao, { aba: 'CONCLUIDAS' })
    expect(concluidas.ok && concluidas.dados.casos).toContainEqual(
      expect.objectContaining({ casoId: JOSE, rotuloDoEstado: 'Devolvida' }),
    )
  })

  it('a Equipe também vê as orientações no Caso, e nenhuma ação da Análise fica disponível', () => {
    const servico = criarServicoDeTeste()
    servico.analise.devolver(entrarComo(servico, CARLOS), { casoId: JOSE, orientacoes: ORIENTACOES })

    expect(servico.analise.abrirCaso(entrarComo(servico, 'ana.lima@exemplo.org'), JOSE)).toMatchObject({
      ok: true,
      dados: {
        devolucao: { orientacoes: ORIENTACOES, por: 'Carlos Gomes' },
        acoes: { DEVOLVER: { disponivel: false }, AGENDAR: { disponivel: false } },
      },
    })
  })

  it('a lista da UBS mostra o Caso como Devolvida, com a próxima ação', () => {
    const servico = criarServicoDeTeste()
    servico.analise.devolver(entrarComo(servico, CARLOS), { casoId: JOSE, orientacoes: ORIENTACOES })

    const lista = servico.caso.casosDaUbs(entrarComo(servico, LUANA))
    expect(lista.ok && lista.dados).toContainEqual(
      expect.objectContaining({
        casoId: JOSE,
        rotuloDoEstado: 'Devolvida',
        proximaAcao: 'Seguir as orientações da Equipe',
      }),
    )
  })
})

describe('dados de demonstração da Devolução', () => {
  it('o Caso devolvido da UBS Santa Esperança traz as orientações da Equipe, de quem devolveu e quando', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, 'juliana.souza@exemplo.org')

    const devolvido = servico.caso.abrirCasoDaUbs(juliana, 'caso-devolvido-maria')

    expect(devolvido).toMatchObject({
      ok: true,
      dados: {
        rotuloDoEstado: 'Devolvida',
        equipe: { nome: 'CAPS AD Norte' },
        devolucao: { orientacoes: expect.stringMatching(/\S/), por: 'Helena Vasconcelos', em: '2026-03-25T13:00:00.000Z' },
      },
    })
  })

  it('todo Caso devolvido tem orientações, e nenhum outro Caso tem', () => {
    const servico = criarServicoDeTeste()

    for (const email of ['juliana.souza@exemplo.org', LUANA]) {
      const lista = servico.caso.casosDaUbs(entrarComo(servico, email))
      if (!lista.ok) throw new Error(lista.erro.mensagem)
      for (const { casoId, motivoDaConclusao } of lista.dados) {
        const aberto = servico.caso.abrirCasoDaUbs(entrarComo(servico, email), casoId)
        if (!aberto.ok) throw new Error(aberto.erro.mensagem)
        expect(!!aberto.dados.devolucao, casoId).toBe(motivoDaConclusao === 'DEVOLVIDO')
      }
    }
  })
})

