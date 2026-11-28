import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê (Região Norte)

describe('rascunho da Solicitação', () => {
  it('"Salvar rascunho" com todos os campos vazios cria o Caso em RASCUNHO, na UBS da Conta', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    const salvo = servico.caso.salvarIdentificacao(sessao, { identificacao: {} })
    if (!salvo.ok) throw new Error(salvo.erro.mensagem)

    expect(servico.caso.abrirSolicitacao(sessao, salvo.dados.casoId)).toMatchObject({
      ok: true,
      dados: {
        casoId: salvo.dados.casoId,
        estado: 'RASCUNHO',
        rotuloDoEstado: 'Rascunho',
        protocolo: null,
        ubs: { id: 'ubs-santa-esperanca', nome: 'UBS Santa Esperança' },
        identificacao: {
          esfId: null,
          dataDaSolicitacao: null,
          usuarioSusId: null,
          equipeId: null,
          classificacaoDeRisco: null,
          naturezaDoApoio: [],
          motivo: '',
        },
        usuarioSus: null,
        alteradoEm: '2026-04-16T13:00:00.000Z',
        alteradoPor: 'Juliana Souza',
      },
    })
  })
})

function novoRascunho(servico: ReturnType<typeof criarServicoDeTeste>, email = JULIANA) {
  const salvo = servico.caso.salvarIdentificacao(entrarComo(servico, email), {
    identificacao: { motivo: 'Discutir o caso.' },
  })
  if (!salvo.ok) throw new Error(salvo.erro.mensagem)
  return salvo.dados.casoId
}

describe('continuar o rascunho', () => {
  it('salvar de novo com o casoId altera o mesmo Caso, sem criar outro', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarIdentificacao(sessao, {
      casoId,
      identificacao: { motivo: 'Discutir o caso com a Equipe.', classificacaoDeRisco: 'MEDIO' },
    })

    expect(salvo).toEqual({ ok: true, dados: expect.objectContaining({ casoId }) })
    expect(servico.caso.abrirSolicitacao(sessao, casoId)).toMatchObject({
      dados: { identificacao: { motivo: 'Discutir o caso com a Equipe.', classificacaoDeRisco: 'MEDIO' } },
    })
  })

  it('colega de outra eSF da mesma UBS continua o rascunho, e o carimbo mostra quem salvou por último', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)
    const renato = entrarComo(servico, 'renato.farias@exemplo.org') // UBS Santa Esperança, eSF Jacarandá

    const salvo = servico.caso.salvarIdentificacao(renato, { casoId, identificacao: { motivo: 'Complementado.' } })

    expect(salvo.ok).toBe(true)
    expect(servico.caso.abrirSolicitacao(renato, casoId)).toMatchObject({
      dados: { identificacao: { motivo: 'Complementado.' }, alteradoPor: 'Renato Farias' },
    })
  })

  it('Profissional da UBS de outra UBS não abre nem altera o rascunho', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)
    const luana = entrarComo(servico, 'luana.prado@exemplo.org') // UBS Centro

    const semPermissao = {
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO', mensagem: 'Sem permissão: esta Solicitação é de outra UBS.' },
    }
    expect(servico.caso.abrirSolicitacao(luana, casoId)).toEqual(semPermissao)
    expect(servico.caso.salvarIdentificacao(luana, { casoId, identificacao: {} })).toEqual(semPermissao)
  })

  it('Caso inexistente: não encontrado', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    expect(servico.caso.salvarIdentificacao(sessao, { casoId: 'caso-nao-existe', identificacao: {} })).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('Solicitações da UBS', () => {
  it('a lista mostra os rascunhos de todas as eSF da UBS da Conta e nenhum de outra UBS', () => {
    const servico = criarServicoDeTeste()
    const daJuliana = novoRascunho(servico)
    const doRenato = novoRascunho(servico, 'renato.farias@exemplo.org')
    const deOutraUbs = novoRascunho(servico, 'luana.prado@exemplo.org')

    const lista = servico.caso.solicitacoesDaUbs(entrarComo(servico, JULIANA))
    if (!lista.ok) throw new Error(lista.erro.mensagem)

    const ids = lista.dados.map((s) => s.casoId)
    expect(ids).toContain(daJuliana)
    expect(ids).toContain(doRenato)
    expect(ids).not.toContain(deOutraUbs)
  })
})

describe('opções da etapa 1 "Identificação e solicitação"', () => {
  it('a Unidade de Saúde é a UBS da Conta; a Equipe solicitante, a eSF da Conta; a data, a de hoje', () => {
    const servico = criarServicoDeTeste()

    const opcoes = servico.caso.opcoesDaSolicitacao(entrarComo(servico, 'renato.farias@exemplo.org'))

    expect(opcoes).toMatchObject({
      ok: true,
      dados: {
        ubs: { id: 'ubs-santa-esperanca', nome: 'UBS Santa Esperança' },
        sugestao: { esfId: 'esf-jacaranda', dataDaSolicitacao: '2026-04-16' },
      },
    })
  })

  it('"Equipe solicitante" lista só as eSF da UBS da Conta', () => {
    const servico = criarServicoDeTeste()

    const opcoes = servico.caso.opcoesDaSolicitacao(entrarComo(servico, JULIANA))

    expect(opcoes).toMatchObject({
      dados: {
        esfs: [
          { id: 'esf-ipe', nome: 'eSF Ipê' },
          { id: 'esf-jacaranda', nome: 'eSF Jacarandá' },
        ],
      },
    })
  })

  it('"Serviço matriciador" lista só as Equipes de matriciamento ativas da Região da UBS', () => {
    const servico = criarServicoDeTeste()

    const norte = servico.caso.opcoesDaSolicitacao(entrarComo(servico, JULIANA))
    const sul = servico.caso.opcoesDaSolicitacao(entrarComo(servico, 'camila.teixeira@exemplo.org'))

    expect(norte).toMatchObject({
      dados: {
        servicosMatriciadores: [
          { id: 'equipe-caps-ad-norte', nome: 'CAPS AD Norte' },
          { id: 'equipe-caps-geral-norte', nome: 'CAPS Geral Norte' },
          { id: 'equipe-caps-i-norte', nome: 'CAPS i Norte' },
        ],
      },
    })
    expect(sul).toMatchObject({
      dados: {
        servicosMatriciadores: [
          { id: 'equipe-caps-ad-sul', nome: 'CAPS AD Sul' },
          { id: 'equipe-caps-geral-sul', nome: 'CAPS Geral Sul' },
          { id: 'equipe-caps-i-sul', nome: 'CAPS i Sul' },
        ],
      },
    })
  })

  it('CAPS sem Equipe de matriciamento não aparece; aparece quando o Profissional de Referência cria a Equipe', () => {
    const servico = criarServicoDeTeste()
    const nomes = () => {
      const opcoes = servico.caso.opcoesDaSolicitacao(entrarComo(servico, JULIANA))
      return opcoes.ok ? opcoes.dados.servicosMatriciadores.map((equipe) => equipe.nome) : opcoes
    }
    expect(nomes()).not.toContain('CAPS i Vila Nova')

    servico.equipe.criarEquipe(entrarComo(servico, 'sofia.andrade@exemplo.org'))

    expect(nomes()).toContain('CAPS i Vila Nova')
  })

  it('traz as 6 etapas, na ordem dos mockups, e o limite do Motivo do matriciamento', () => {
    const servico = criarServicoDeTeste()

    const opcoes = servico.caso.opcoesDaSolicitacao(entrarComo(servico, JULIANA))

    expect(opcoes).toMatchObject({
      dados: {
        etapas: [
          'Identificação e solicitação',
          'Contextualização do caso',
          'História e intervenções',
          'Família e território',
          'Avaliação da equipe',
          'Participação e envio',
        ],
        limites: { motivo: 1000 },
      },
    })
  })
})

const ETAPA_1_COMPLETA = {
  esfId: 'esf-ipe',
  dataDaSolicitacao: '2026-04-16',
  usuarioSusId: 'usuario-maria-santos',
  equipeId: 'equipe-caps-ad-norte',
  classificacaoDeRisco: 'ALTO',
  naturezaDoApoio: ['TECNICO_PEDAGOGICO', 'ASSISTENCIAL'],
  motivo: 'Usuária com uso abusivo de álcool e sintomas depressivos; a equipe pede apoio para o manejo.',
} as const

describe('validação da etapa 1 ("Avançar")', () => {
  it('com a etapa vazia, salva o rascunho e diz exatamente quais obrigatórios faltam', () => {
    const servico = criarServicoDeTeste()

    const salvo = servico.caso.salvarIdentificacao(entrarComo(servico, JULIANA), { identificacao: {} })

    expect(salvo).toEqual({
      ok: true,
      dados: {
        casoId: expect.any(String),
        pendencias: {
          esfId: 'Escolha a Equipe solicitante.',
          dataDaSolicitacao: 'Informe a data da solicitação.',
          usuarioSusId: 'Escolha ou cadastre o Usuário(a).',
          equipeId: 'Escolha o Serviço matriciador.',
          classificacaoDeRisco: 'Escolha a Classificação de risco em saúde mental.',
          naturezaDoApoio: 'Marque pelo menos uma Natureza do apoio solicitado.',
          motivo: 'Descreva o Motivo do matriciamento.',
        },
        alteradoEm: '2026-04-16T13:00:00.000Z',
      },
    })
  })

  it('Motivo só com espaços continua faltando', () => {
    const servico = criarServicoDeTeste()

    const salvo = servico.caso.salvarIdentificacao(entrarComo(servico, JULIANA), {
      identificacao: { ...ETAPA_1_COMPLETA, naturezaDoApoio: [...ETAPA_1_COMPLETA.naturezaDoApoio], motivo: '   ' },
    })

    expect(salvo).toMatchObject({ ok: true, dados: { pendencias: { motivo: 'Descreva o Motivo do matriciamento.' } } })
  })

  it('com todos os obrigatórios, não há pendências e a etapa 1 fica marcada como concluída', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    const salvo = servico.caso.salvarIdentificacao(sessao, {
      identificacao: { ...ETAPA_1_COMPLETA, naturezaDoApoio: [...ETAPA_1_COMPLETA.naturezaDoApoio] },
    })
    if (!salvo.ok) throw new Error(salvo.erro.mensagem)

    expect(salvo.dados.pendencias).toEqual({})
    expect(servico.caso.abrirSolicitacao(sessao, salvo.dados.casoId)).toMatchObject({
      dados: {
        etapas: [
          { numero: 1, titulo: 'Identificação e solicitação', concluida: true },
          { numero: 2, titulo: 'Contextualização do caso', concluida: false },
          { numero: 3, titulo: 'História e intervenções', concluida: false },
          { numero: 4, titulo: 'Família e território', concluida: false },
          { numero: 5, titulo: 'Avaliação da equipe', concluida: false },
          { numero: 6, titulo: 'Participação e envio', concluida: false },
        ],
        usuarioSus: { identificador: 'US-000101', nome: 'Maria da Silva Santos', cpfCns: '703.XXX.XXX-XX' },
      },
    })
  })

  it('etapa 1 incompleta não fica marcada como concluída', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    expect(servico.caso.abrirSolicitacao(sessao, novoRascunho(servico))).toMatchObject({
      dados: { etapas: [{ numero: 1, concluida: false }, {}, {}, {}, {}, {}] },
    })
  })
})

describe('valores inválidos na etapa 1 são recusados, mesmo no rascunho', () => {
  it.each([
    ['Motivo com mais de 1.000 caracteres', { motivo: 'a'.repeat(1001) }, { motivo: 'O Motivo do matriciamento pode ter até 1.000 caracteres.' }],
    ['eSF de outra UBS', { esfId: 'esf-aroeira' }, { esfId: 'Escolha uma eSF da sua UBS.' }],
    ['Equipe de matriciamento de outra Região', { equipeId: 'equipe-caps-geral-sul' }, { equipeId: 'Escolha uma Equipe de matriciamento ativa da sua Região.' }],
    ['Usuário do SUS inexistente', { usuarioSusId: 'usuario-nao-existe' }, { usuarioSusId: 'Usuário do SUS não encontrado. Busque de novo ou cadastre.' }],
    ['data inexistente', { dataDaSolicitacao: '2026-02-30' }, { dataDaSolicitacao: 'Informe uma data da solicitação válida.' }],
  ])('%s', (_caso, identificacao, campos) => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const antes = servico.caso.solicitacoesDaUbs(sessao)

    const salvo = servico.caso.salvarIdentificacao(sessao, { identificacao })

    expect(salvo).toEqual({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', mensagem: 'Confira os campos destacados.', campos },
    })
    expect(servico.caso.solicitacoesDaUbs(sessao)).toEqual(antes)
  })

  it('Motivo com exatamente 1.000 caracteres é aceito', () => {
    const servico = criarServicoDeTeste()

    expect(
      servico.caso.salvarIdentificacao(entrarComo(servico, JULIANA), { identificacao: { motivo: 'a'.repeat(1000) } }).ok,
    ).toBe(true)
  })

  it('valor inválido não altera um rascunho já salvo', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const casoId = novoRascunho(servico)

    servico.caso.salvarIdentificacao(sessao, { casoId, identificacao: { motivo: 'b'.repeat(1001) } })

    expect(servico.caso.abrirSolicitacao(sessao, casoId)).toMatchObject({ dados: { identificacao: { motivo: 'Discutir o caso.' } } })
  })
})

describe('permissões da Solicitação', () => {
  it.each([
    ['Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não inicia, não lista, não abre e não altera Solicitação', (_perfil, email) => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)
    const sessao = entrarComo(servico, email)
    const semPermissao = { ok: false, erro: { codigo: 'SEM_PERMISSAO' } }

    expect(servico.caso.opcoesDaSolicitacao(sessao)).toMatchObject(semPermissao)
    expect(servico.caso.salvarIdentificacao(sessao, { identificacao: {} })).toMatchObject(semPermissao)
    expect(servico.caso.solicitacoesDaUbs(sessao)).toMatchObject(semPermissao)
    expect(servico.caso.abrirSolicitacao(sessao, casoId)).toMatchObject(semPermissao)
    expect(servico.caso.salvarIdentificacao(sessao, { casoId, identificacao: {} })).toMatchObject(semPermissao)
  })

  it('sessão encerrada não salva rascunho', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    servico.autenticacao.sair(sessao)

    expect(servico.caso.salvarIdentificacao(sessao, { identificacao: {} })).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })
})

describe('dados de demonstração da Solicitação', () => {
  it('a UBS Santa Esperança já tem rascunhos das duas eSF (um com a etapa 1 completa e um a continuar) e duas enviadas', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const lista = servico.caso.solicitacoesDaUbs(sessao)
    if (!lista.ok) throw new Error(lista.erro.mensagem)
    // Os Casos nos estados depois do Envio (Em análise…) são do acompanhamento: ver acompanhamento.test.ts.
    const rascunhosEEnviadas = lista.dados.filter((s) => s.estado === 'RASCUNHO' || s.estado === 'ENVIADO')

    expect(rascunhosEEnviadas).toEqual([
      {
        casoId: 'caso-enviado-raimunda',
        estado: 'ENVIADO',
        rotuloDoEstado: 'Enviada',
        protocolo: 'MAT-2026-0157',
        dataDaSolicitacao: '2026-04-12',
        usuarioSus: 'Raimunda Costa Barros (US-000105)',
        esf: 'eSF Ipê',
        alteradoEm: '2026-04-15T15:24:00.000Z',
        alteradoPor: 'Juliana Souza',
      },
      {
        casoId: 'caso-rascunho-antonio',
        estado: 'RASCUNHO',
        rotuloDoEstado: 'Rascunho',
        protocolo: null,
        dataDaSolicitacao: '2026-04-15',
        usuarioSus: 'Antônio Sousa Pereira (US-000102)',
        esf: 'eSF Jacarandá',
        alteradoEm: '2026-04-15T13:00:00.000Z',
        alteradoPor: 'Renato Farias',
      },
      {
        casoId: 'caso-rascunho-maria',
        estado: 'RASCUNHO',
        rotuloDoEstado: 'Rascunho',
        protocolo: null,
        dataDaSolicitacao: '2026-04-14',
        usuarioSus: 'Maria da Silva Santos (US-000101)',
        esf: 'eSF Ipê',
        alteradoEm: '2026-04-14T13:00:00.000Z',
        alteradoPor: 'Juliana Souza',
      },
      {
        casoId: 'caso-enviado-joao',
        estado: 'ENVIADO',
        rotuloDoEstado: 'Enviada',
        protocolo: 'MAT-2026-0156',
        dataDaSolicitacao: '2026-04-11',
        usuarioSus: 'João Pedro Almeida (US-000104)',
        esf: 'eSF Jacarandá',
        alteradoEm: '2026-04-13T13:00:00.000Z',
        alteradoPor: 'Renato Farias',
      },
    ])
    expect(servico.caso.abrirSolicitacao(sessao, 'caso-rascunho-maria')).toMatchObject({
      dados: { etapas: [{ numero: 1, concluida: true }, {}, {}, {}, {}, {}] },
    })
    expect(servico.caso.abrirSolicitacao(sessao, 'caso-rascunho-antonio')).toMatchObject({
      dados: { etapas: [{ numero: 1, concluida: false }, {}, {}, {}, {}, {}] },
    })
  })

  it('os rascunhos de demonstração respeitam as regras: salvar de novo, sem mudar nada, é aceito', () => {
    const servico = criarServicoDeTeste()
    const rascunhos: [string, string][] = [
      ['caso-rascunho-maria', JULIANA],
      ['caso-rascunho-antonio', JULIANA],
      ['caso-rascunho-francisca', 'luana.prado@exemplo.org'],
    ]

    for (const [casoId, email] of rascunhos) {
      expect(servico.caso.salvarIdentificacao(entrarComo(servico, email), { casoId, identificacao: {} }).ok).toBe(true)
    }
  })
})
