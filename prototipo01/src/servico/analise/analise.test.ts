import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora do CAPS Geral Norte
const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança

/** Enviado ao CAPS Geral Norte pela UBS Santa Esperança, ontem às 12h24. */
const RAIMUNDA = 'caso-enviado-raimunda'

describe('primeira abertura pela Equipe', () => {
  it('o Caso ENVIADO passa a EM_ANALISE, com quem abriu e quando', () => {
    const servico = criarServicoDeTeste()

    const aberto = servico.analise.abrirCaso(entrarComo(servico, CARLOS), RAIMUNDA)

    expect(aberto).toMatchObject({
      ok: true,
      dados: {
        casoId: RAIMUNDA,
        estado: 'EM_ANALISE',
        passouParaAnalise: true,
        abertoPelaEquipe: { por: 'Carlos Gomes', em: '2026-04-16T13:00:00.000Z' },
      },
    })
    expect(servico.caso.abrirSolicitacao(entrarComo(servico, JULIANA), RAIMUNDA)).toMatchObject({
      ok: true,
      dados: { estado: 'EM_ANALISE', rotuloDoEstado: 'Em análise' },
    })
  })

  it('as aberturas seguintes não mudam o Caso nem quem o abriu primeiro', () => {
    const servico = criarServicoDeTeste()
    servico.analise.abrirCaso(entrarComo(servico, CARLOS), RAIMUNDA)
    const depois = servico.caso.abrirSolicitacao(entrarComo(servico, JULIANA), RAIMUNDA)

    const deNovo = servico.analise.abrirCaso(entrarComo(servico, ANA), RAIMUNDA)

    expect(deNovo).toMatchObject({
      ok: true,
      dados: {
        estado: 'EM_ANALISE',
        passouParaAnalise: false,
        abertoPelaEquipe: { por: 'Carlos Gomes', em: '2026-04-16T13:00:00.000Z' },
      },
    })
    expect(servico.caso.abrirSolicitacao(entrarComo(servico, JULIANA), RAIMUNDA)).toEqual(depois)
  })
})

describe('a Equipe só vê os Casos enviados a ela', () => {
  it.each([
    ['a Profissional de Referência de outra Equipe', 'helena.vasconcelos@exemplo.org'],
    ['um Matriciador de outra Equipe', 'isabela.castro@exemplo.org'],
    ['a Profissional da UBS', JULIANA],
    ['o Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
  ])('%s não abre o Caso, que continua ENVIADO', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.abrirCaso(entrarComo(servico, email), RAIMUNDA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.caso.abrirSolicitacao(entrarComo(servico, JULIANA), RAIMUNDA)).toMatchObject({
      dados: { estado: 'ENVIADO' },
    })
  })

  it('o rascunho que escolheu a Equipe ainda não chegou a ela', () => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), 'caso-rascunho-francisca')).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('Caso inexistente', () => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), 'caso-que-nao-existe')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })

  it('o Matriciador removido da Equipe perde a sessão e não abre o Caso', () => {
    const servico = criarServicoDeTeste()
    const sessaoDoTiago = entrarComo(servico, 'tiago.rocha@exemplo.org')
    servico.equipe.removerMatriciador(entrarComo(servico, CARLOS), 'conta-tiago-rocha')

    expect(servico.analise.abrirCaso(sessaoDoTiago, RAIMUNDA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })
})

type Servico = ReturnType<typeof criarServicoDeTeste>

function gestao(servico: Servico, email: string, filtro?: Parameters<Servico['analise']['gestaoDoMatriciamento']>[1]) {
  const resultado = servico.analise.gestaoDoMatriciamento(entrarComo(servico, email), filtro)
  if (!resultado.ok) throw new Error(resultado.erro.mensagem)
  return resultado.dados
}

const totais = (dados: ReturnType<typeof gestao>) => Object.fromEntries(dados.abas.map((aba) => [aba.aba, aba.total]))

describe('Gestão do matriciamento', () => {
  it('mostra o CAPS e as cinco abas com contadores, na ordem da tela', () => {
    const servico = criarServicoDeTeste()

    const dados = gestao(servico, CARLOS)

    expect(dados.caps).toEqual({ id: 'caps-geral-norte', nome: 'CAPS Geral Norte' })
    expect(dados.abas.map((aba) => aba.rotulo)).toEqual([
      'Solicitações recebidas',
      'Em análise',
      'Em agendamento',
      'Em acompanhamento',
      'Concluídas',
    ])
  })

  it('abrir um Caso recebido o leva de "Solicitações recebidas" para "Em análise"', () => {
    const servico = criarServicoDeTeste()
    const antes = totais(gestao(servico, ANA))

    servico.analise.abrirCaso(entrarComo(servico, ANA), RAIMUNDA)

    const depois = gestao(servico, ANA, { aba: 'EM_ANALISE' })
    expect(totais(depois)).toEqual({ ...antes, RECEBIDAS: antes.RECEBIDAS - 1, EM_ANALISE: antes.EM_ANALISE + 1 })
    expect(depois.casos.map((caso) => caso.casoId)).toContain(RAIMUNDA)
    expect(gestao(servico, ANA).casos.map((caso) => caso.casoId)).not.toContain(RAIMUNDA)
  })

  it('cada Caso da lista traz a UBS de origem, o Usuário por iniciais e idade, a data de Envio e a classificação', () => {
    const servico = criarServicoDeTeste()

    const recebidas = gestao(servico, CARLOS, { aba: 'RECEBIDAS' }).casos

    expect(recebidas).toContainEqual({
      casoId: RAIMUNDA,
      protocolo: 'MAT-2026-0157',
      ubs: 'UBS Santa Esperança',
      usuarioSus: 'R.C.B. (55 anos)',
      enviadoEm: '2026-04-15T15:24:00.000Z',
      estado: 'ENVIADO',
      rotuloDoEstado: 'Recebida',
      classificacao: { origem: 'UBS', grau: 'ALTA', rotulo: 'Risco alto (UBS)' },
    })
  })

  it('a lista vem do Envio mais recente ao mais antigo', () => {
    const servico = criarServicoDeTeste()

    const enviados = gestao(servico, CARLOS).casos.map((caso) => caso.enviadoEm)

    expect(enviados).toEqual([...enviados].sort().reverse())
  })

  it('cada Equipe vê só os Casos enviados a ela', () => {
    const servico = criarServicoDeTeste()
    const todos = (email: string) =>
      gestao(servico, email).abas.flatMap(({ aba }) => gestao(servico, email, { aba }).casos.map((caso) => caso.casoId))

    const doCapsGeral = todos(CARLOS)
    const doCapsI = todos('marcos.pacheco@exemplo.org')
    const doCapsAd = todos('helena.vasconcelos@exemplo.org')

    expect(doCapsGeral).toContain(RAIMUNDA)
    expect(doCapsI).toContain('caso-enviado-joao')
    expect(doCapsGeral).not.toContain('caso-enviado-joao')
    expect([...doCapsI, ...doCapsAd]).not.toContain(RAIMUNDA)
    expect(new Set([...doCapsGeral, ...doCapsI, ...doCapsAd]).size).toBe(doCapsGeral.length + doCapsI.length + doCapsAd.length)
    expect(todos(ANA)).toEqual(doCapsGeral)
  })

  it('o filtro procura pela UBS, pelas iniciais ou pelo protocolo, sem mexer nos contadores', () => {
    const servico = criarServicoDeTeste()
    const semFiltro = gestao(servico, CARLOS)

    const filtrado = gestao(servico, CARLOS, { busca: 'santa esperanca' })

    expect(filtrado.casos.map((caso) => caso.casoId)).toEqual([RAIMUNDA])
    expect(filtrado.abas).toEqual(semFiltro.abas)
    expect(gestao(servico, CARLOS, { busca: 'r.c.b' }).casos.map((caso) => caso.casoId)).toEqual([RAIMUNDA])
    expect(gestao(servico, CARLOS, { busca: '0157' }).casos.map((caso) => caso.casoId)).toEqual([RAIMUNDA])
  })

  it('o filtro por classificação usa a mesma classificação que a lista mostra', () => {
    const servico = criarServicoDeTeste()

    const altas = gestao(servico, CARLOS, { classificacao: 'ALTA' }).casos

    expect(altas.map((caso) => caso.casoId)).toContain(RAIMUNDA)
    expect(altas.every((caso) => caso.classificacao?.grau === 'ALTA')).toBe(true)
    expect(gestao(servico, CARLOS, { classificacao: 'BAIXA' }).casos.map((caso) => caso.casoId)).not.toContain(RAIMUNDA)
  })

  it.each([
    ['a Profissional da UBS', JULIANA],
    ['o Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
  ])('%s não abre a Gestão do matriciamento', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.gestaoDoMatriciamento(entrarComo(servico, email))).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('o CAPS que ainda não tem Equipe não tem Casos', () => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.gestaoDoMatriciamento(entrarComo(servico, 'sofia.andrade@exemplo.org'))).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('Classificação da Equipe', () => {
  function emAnalise(servico: Servico) {
    const aberto = servico.analise.abrirCaso(entrarComo(servico, CARLOS), RAIMUNDA)
    if (!aberto.ok) throw new Error(aberto.erro.mensagem)
  }

  it.each([
    ['a Profissional de Referência', CARLOS],
    ['a Matriciadora', ANA],
  ])('%s classifica o Caso em análise, sem alterar a Classificação de risco da UBS', (_quem, email) => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)

    const classificado = servico.analise.classificar(entrarComo(servico, email), { casoId: RAIMUNDA, classificacao: 'MEDIA' })

    expect(classificado).toMatchObject({
      ok: true,
      dados: { estado: 'EM_ANALISE', classificacaoDaEquipe: 'MEDIA', classificacaoDeRisco: 'ALTO' },
    })
    expect(servico.caso.abrirSolicitacao(entrarComo(servico, JULIANA), RAIMUNDA)).toMatchObject({
      dados: { identificacao: { classificacaoDeRisco: 'ALTO' } },
    })
  })

  it('a lista passa a mostrar a classificação da Equipe, com o nome', () => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)

    servico.analise.classificar(entrarComo(servico, ANA), { casoId: RAIMUNDA, classificacao: 'BAIXA' })

    const linha = gestao(servico, CARLOS, { aba: 'EM_ANALISE' }).casos.find((caso) => caso.casoId === RAIMUNDA)
    expect(linha?.classificacao).toEqual({ origem: 'EQUIPE', grau: 'BAIXA', rotulo: 'Baixa (Equipe)' })
  })

  it('a Equipe pode rever a classificação durante a Análise', () => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)
    servico.analise.classificar(entrarComo(servico, ANA), { casoId: RAIMUNDA, classificacao: 'BAIXA' })

    const revisto = servico.analise.classificar(entrarComo(servico, CARLOS), { casoId: RAIMUNDA, classificacao: 'ALTA' })

    expect(revisto).toMatchObject({ ok: true, dados: { classificacaoDaEquipe: 'ALTA' } })
  })

  it('o Caso ainda não aberto pela Equipe não é classificado', () => {
    const servico = criarServicoDeTeste()

    expect(
      servico.analise.classificar(entrarComo(servico, CARLOS), { casoId: RAIMUNDA, classificacao: 'ALTA' }),
    ).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA' } })
  })

  it('só Baixa, Média ou Alta', () => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)

    expect(
      servico.analise.classificar(entrarComo(servico, CARLOS), {
        casoId: RAIMUNDA,
        classificacao: 'URGENTE' as never,
      }),
    ).toMatchObject({ ok: false, erro: { codigo: 'CAMPOS_INVALIDOS', campos: { classificacao: expect.any(String) } } })
  })

  it.each([
    ['outra Equipe', 'helena.vasconcelos@exemplo.org'],
    ['a Profissional da UBS', JULIANA],
  ])('%s não classifica o Caso', (_quem, email) => {
    const servico = criarServicoDeTeste()
    emAnalise(servico)

    expect(
      servico.analise.classificar(entrarComo(servico, email), { casoId: RAIMUNDA, classificacao: 'ALTA' }),
    ).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })
})

describe('bloco "Ações" do Caso em análise', () => {
  it('para o Matriciador, agendar e devolver ficam indisponíveis, com a explicação', () => {
    const servico = criarServicoDeTeste()

    const aberto = servico.analise.abrirCaso(entrarComo(servico, ANA), RAIMUNDA)

    expect(aberto).toMatchObject({
      ok: true,
      dados: {
        acoes: {
          CLASSIFICAR: { disponivel: true },
          SOLICITAR_INFORMACOES: { disponivel: true },
          AGENDAR: { disponivel: false, motivo: 'Agendar a Reunião de matriciamento cabe ao Profissional de Referência.' },
          DEVOLVER: { disponivel: false, motivo: 'Devolver à UBS cabe ao Profissional de Referência.' },
        },
      },
    })
  })

  it('para o Profissional de Referência, todas as ações da Análise ficam disponíveis', () => {
    const servico = criarServicoDeTeste()

    const aberto = servico.analise.abrirCaso(entrarComo(servico, CARLOS), RAIMUNDA)

    expect(aberto).toMatchObject({
      ok: true,
      dados: {
        acoes: {
          CLASSIFICAR: { disponivel: true },
          SOLICITAR_INFORMACOES: { disponivel: true },
          AGENDAR: { disponivel: true },
          DEVOLVER: { disponivel: true },
        },
      },
    })
  })
})

describe('tela do Caso para a Equipe', () => {
  it('traz o protocolo, a UBS de origem, o Usuário por iniciais e idade, a data, o risco e a Solicitação', () => {
    const servico = criarServicoDeTeste()

    const aberto = servico.analise.abrirCaso(entrarComo(servico, CARLOS), RAIMUNDA)

    expect(aberto).toMatchObject({
      ok: true,
      dados: {
        protocolo: 'MAT-2026-0157',
        rotuloDoEstado: 'Em análise',
        aba: 'EM_ANALISE',
        ubs: { nome: 'UBS Santa Esperança' },
        esf: { nome: 'eSF Ipê' },
        usuarioSus: { iniciais: 'R.C.B.', idade: 55 },
        enviadoEm: '2026-04-15T15:24:00.000Z',
        classificacaoDeRisco: 'ALTO',
        solicitacao: {
          identificacao: { naturezaDoApoio: ['ASSISTENCIAL'] },
          avaliacao: { sintese: 'Usuária com ansiedade e luto; foco na adesão ao tratamento e na rede de apoio.' },
          participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM' },
        },
      },
    })
  })

  it('a Equipe não recebe o nome nem o documento do Usuário do SUS', () => {
    const servico = criarServicoDeTeste()

    const aberto = servico.analise.abrirCaso(entrarComo(servico, CARLOS), RAIMUNDA)

    expect(JSON.stringify(aberto)).not.toMatch(/Raimunda|512\.XXX|usuario-raimunda-costa/)
  })
})

describe('dados de demonstração da Análise', () => {
  it('o CAPS Geral Norte tem Solicitações recebidas e Casos em análise, um deles já classificado pela Equipe', () => {
    const servico = criarServicoDeTeste()

    const dados = gestao(servico, CARLOS)
    const emAnalise = gestao(servico, CARLOS, { aba: 'EM_ANALISE' }).casos

    expect(totais(dados)).toEqual({ RECEBIDAS: 3, EM_ANALISE: 5, EM_AGENDAMENTO: 5, EM_ACOMPANHAMENTO: 1, CONCLUIDAS: 1 })
    expect(emAnalise).toContainEqual(
      expect.objectContaining({
        ubs: 'UBS Centro',
        classificacao: { origem: 'EQUIPE', grau: 'MEDIA', rotulo: 'Média (Equipe)' },
      }),
    )
  })

  it('os Casos em análise já foram abertos por alguém da Equipe', () => {
    const servico = criarServicoDeTeste()

    for (const { casoId } of gestao(servico, CARLOS, { aba: 'EM_ANALISE' }).casos) {
      const aberto = servico.analise.abrirCaso(entrarComo(servico, CARLOS), casoId)
      if (!aberto.ok || !aberto.dados.abertoPelaEquipe) throw new Error(`${casoId} sem abertura pela Equipe`)
      expect(aberto.dados.abertoPelaEquipe.em < '2026-04-16T13:00:00.000Z').toBe(true)
    }
  })

  it('as Solicitações dos Casos enviados à Equipe estão completas, como o Envio exige', () => {
    const servico = criarServicoDeTeste()
    const daUbsCentro = entrarComo(servico, 'luana.prado@exemplo.org')

    const recebidas = gestao(servico, CARLOS).casos
    const emAnalise = gestao(servico, CARLOS, { aba: 'EM_ANALISE' }).casos
    for (const { casoId, ubs } of [...recebidas, ...emAnalise].filter((caso) => caso.ubs === 'UBS Centro')) {
      const aberta = servico.caso.abrirSolicitacao(daUbsCentro, casoId)
      expect(aberta.ok && aberta.dados.etapas.every((etapa) => etapa.concluida), `${casoId} (${ubs})`).toBe(true)
    }
  })
})
