import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS

describe('o Coordenador da RAPS consulta os Casos de todas as Regiões', () => {
  it('a lista traz Casos da Região Norte e da Região Sul', () => {
    const servico = criarServicoDeTeste()

    const consulta = servico.consulta.casos(entrarComo(servico, PAULO))

    expect(consulta.ok).toBe(true)
    if (!consulta.ok) return
    const regioes = new Set(consulta.dados.casos.map((caso) => caso.regiao))
    expect(regioes).toEqual(new Set(['Região Norte', 'Região Sul']))
    expect(consulta.dados.casos).toContainEqual(
      expect.objectContaining({ casoId: 'caso-enviado-raimunda', ubs: 'UBS Santa Esperança', equipe: 'CAPS Geral Norte' }),
    )
  })
})

describe('filtros da lista (US 24)', () => {
  const ids = (resultado: ReturnType<ReturnType<typeof criarServicoDeTeste>['consulta']['casos']>) =>
    resultado.ok ? resultado.dados.casos.map((caso) => caso.casoId).sort() : resultado.erro.codigo

  it('por Região', () => {
    const servico = criarServicoDeTeste()

    const sul = servico.consulta.casos(entrarComo(servico, PAULO), { regiaoId: 'regiao-sul' })

    expect(ids(sul)).toEqual([
      'caso-em-analise-helio',
      'caso-em-analise-pedro',
      'caso-em-andamento-sonia',
      'caso-enviado-rosa',
    ])
  })

  it('por UBS', () => {
    const servico = criarServicoDeTeste()

    const terrenosNovos = servico.consulta.casos(entrarComo(servico, PAULO), { ubsId: 'ubs-terrenos-novos' })

    expect(ids(terrenosNovos)).toEqual(['caso-em-analise-helio', 'caso-em-analise-pedro'])
  })

  it('por Equipe de matriciamento: só os Casos que escolheram aquela Equipe', () => {
    const servico = criarServicoDeTeste()

    const capsINorte = servico.consulta.casos(entrarComo(servico, PAULO), { equipeId: 'equipe-caps-i-norte' })

    expect(ids(capsINorte)).toEqual(['caso-acompanhamento-joao', 'caso-enviado-joao'])
  })

  it('por estado, combinado com a Região', () => {
    const servico = criarServicoDeTeste()

    const emAnaliseNoSul = servico.consulta.casos(entrarComo(servico, PAULO), { regiaoId: 'regiao-sul', estado: 'EM_ANALISE' })

    expect(ids(emAnaliseNoSul)).toEqual(['caso-em-analise-helio', 'caso-em-analise-pedro'])
  })
})

describe('opções dos filtros', () => {
  it('Regiões ativas, UBS e Equipes de matriciamento de cada Região, e todos os estados do Caso', () => {
    const servico = criarServicoDeTeste()

    const consulta = servico.consulta.casos(entrarComo(servico, PAULO))

    expect(consulta.ok).toBe(true)
    if (!consulta.ok) return
    const { opcoes } = consulta.dados
    expect(opcoes.regioes).toEqual([
      { id: 'regiao-norte', nome: 'Região Norte' },
      { id: 'regiao-sul', nome: 'Região Sul' },
    ])
    expect(opcoes.ubs).toContainEqual({ id: 'ubs-sinha-saboia', nome: 'UBS Sinhá Saboia', regiaoId: 'regiao-sul' })
    expect(opcoes.ubs.map((ubs) => ubs.id)).not.toContain('ubs-vila-antiga')
    expect(opcoes.equipes).toContainEqual({ id: 'equipe-caps-ad-sul', nome: 'CAPS AD Sul', regiaoId: 'regiao-sul' })
    expect(opcoes.equipes).toHaveLength(6)
    expect(opcoes.estados.map((estado) => estado.rotulo)).toEqual([
      'Rascunho',
      'Enviada',
      'Em análise',
      'Aguardando a UBS',
      'Reunião agendada',
      'Em acompanhamento',
      'Concluída ou devolvida',
    ])
  })
})

describe('a consulta é só do Coordenador da RAPS', () => {
  it.each([
    ['a Administradora do sistema', 'marta.ribeiro@exemplo.org'],
    ['a Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['o Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['a Matriciadora', 'ana.lima@exemplo.org'],
  ])('%s não consulta a lista nem abre um Caso por ela', (_quem, email) => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, email)

    expect(servico.consulta.casos(sessao)).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
    expect(servico.consulta.abrirCaso(sessao, 'caso-enviado-raimunda')).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

describe('o Coordenador abre o Caso e a Solicitação só para leitura', () => {
  it('abre um Caso de outra Região com a Solicitação inteira, a Região e o Usuário só por iniciais e idade', () => {
    const servico = criarServicoDeTeste()

    const aberto = servico.consulta.abrirCaso(entrarComo(servico, PAULO), 'caso-em-analise-helio')

    expect(aberto).toMatchObject({
      ok: true,
      dados: {
        casoId: 'caso-em-analise-helio',
        protocolo: 'MAT-2026-0143',
        regiao: { id: 'regiao-sul', nome: 'Região Sul' },
        ubs: { nome: 'UBS Terrenos Novos' },
        equipe: { nome: 'CAPS Geral Sul' },
        usuarioSus: { iniciais: 'H.M.F.', idade: 62 },
        rotuloDoEstado: 'Em análise',
        proximaAcao: null,
        solicitacao: {
          identificacao: { usuarioSusId: null, classificacaoDeRisco: 'ALTO' },
          historia: { fatorDesencadeante: 'Morte da esposa após longa doença.' },
        },
      },
    })
  })

  it('abrir um Caso recebido não o leva a Em análise: só a Equipe faz isso', () => {
    const servico = criarServicoDeTeste()
    const paulo = entrarComo(servico, PAULO)

    servico.consulta.abrirCaso(paulo, 'caso-enviado-rosa')

    expect(servico.consulta.abrirCaso(paulo, 'caso-enviado-rosa')).toMatchObject({
      ok: true,
      dados: { estado: 'ENVIADO', rotuloDoEstado: 'Enviada' },
    })
    expect(servico.analise.abrirCaso(entrarComo(servico, 'rafael.cunha@exemplo.org'), 'caso-enviado-rosa')).toMatchObject({
      ok: true,
      dados: { passouParaAnalise: true },
    })
  })

  it('Caso inexistente', () => {
    const servico = criarServicoDeTeste()

    expect(servico.consulta.abrirCaso(entrarComo(servico, PAULO), 'caso-que-nao-existe')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })

  it('os Anexos do Caso também ficam visíveis', () => {
    const servico = criarServicoDeTeste()

    expect(servico.anexo.anexosDoCaso(entrarComo(servico, PAULO), 'caso-enviado-raimunda')).toMatchObject({ ok: true })
  })
})

describe('o Coordenador não altera nada', () => {
  type Servico = ReturnType<typeof criarServicoDeTeste>
  type Sessao = ReturnType<typeof entrarComo>

  const RASCUNHO = 'caso-rascunho-maria'
  const ENVIADO = 'caso-enviado-rosa'
  const EM_ANALISE = 'caso-em-analise-helio'
  const REUNIAO = 'reuniao-presencial-mateus'
  const NA_REUNIAO = 'caso-reuniao-mateus'

  const ALTERACOES: [string, (servico: Servico, sessao: Sessao) => { ok: boolean }][] = [
    ['criar uma Solicitação', (s, sessao) => s.caso.salvarIdentificacao(sessao, { identificacao: { motivo: 'Teste.' } })],
    [
      'editar a etapa 1 de um rascunho',
      (s, sessao) => s.caso.salvarIdentificacao(sessao, { casoId: RASCUNHO, identificacao: { motivo: 'Outro motivo.' } }),
    ],
    [
      'editar outra etapa de um rascunho',
      (s, sessao) => s.caso.salvarEtapa(sessao, { casoId: RASCUNHO, etapa: 'avaliacao', dados: { sintese: 'Outra síntese.' } }),
    ],
    ['enviar a Solicitação', (s, sessao) => s.caso.enviarSolicitacao(sessao, { casoId: RASCUNHO, equipeId: 'equipe-caps-ad-norte' })],
    ['criar um Caso derivado a partir de outro Caso', (s, sessao) => s.caso.criarCasoDerivado(sessao, 'caso-discutido-claudia')],
    [
      'anexar um arquivo',
      (s, sessao) =>
        s.anexo.anexarNaSolicitacao(sessao, {
          casoId: RASCUNHO,
          categoria: 'GENOGRAMA',
          arquivo: { nome: 'genograma.png', tipo: 'image/png', tamanho: 1024 },
        }),
    ],
    ['abrir o Caso como a Equipe, levando-o a Em análise', (s, sessao) => s.analise.abrirCaso(sessao, ENVIADO)],
    ['registrar a Classificação da Equipe', (s, sessao) => s.analise.classificar(sessao, { casoId: EM_ANALISE, classificacao: 'ALTA' })],
    ['fazer a Devolução', (s, sessao) => s.analise.devolver(sessao, { casoId: EM_ANALISE, orientacoes: 'Orientações.' })],
    ['concluir o Caso', (s, sessao) => s.analise.concluir(sessao, 'caso-discutido-claudia')],
    [
      'incluir o Caso numa Reunião agendada',
      (s, sessao) =>
        s.reuniao.incluirCasoNaReuniao(sessao, {
          casoId: EM_ANALISE,
          reuniaoId: 'reuniao-presencial-antonio',
          caso: {
            horario: '11:00',
            duracaoEmMinutos: 60,
            participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
            objetivos: 'Definir a conduta.',
          },
        }),
    ],
    [
      'cadastrar um Usuário do SUS',
      (s, sessao) =>
        s.usuarioSus.cadastrar(sessao, { nome: 'Teste da Silva', dataDeNascimento: '1990-01-01', municipio: 'Fortaleza', cpfCns: null }),
    ],
    [
      'alterar um Usuário do SUS',
      (s, sessao) =>
        s.usuarioSus.alterar(sessao, 'usuario-helio-matos', {
          nome: 'Hélio Matos',
          dataDeNascimento: '1964-03-17',
          municipio: 'Maranguape',
          cpfCns: null,
        }),
    ],
    ['iniciar uma Reunião', (s, sessao) => s.reuniao.iniciar(sessao, REUNIAO)],
    ['reagendar uma Reunião agendada', (s, sessao) => s.reuniao.reagendar(sessao, { reuniaoId: REUNIAO, data: '2026-04-24' })],
    [
      'mudar o horário de um Caso na Reunião',
      (s, sessao) => s.reuniao.alterarHorarioDoCaso(sessao, { reuniaoId: REUNIAO, casoId: NA_REUNIAO, horario: '14:00', duracaoEmMinutos: 45 }),
    ],
    [
      'alterar a composição de uma Reunião',
      (s, sessao) => s.reuniao.alterarComposicao(sessao, { reuniaoId: REUNIAO, composicao: ['conta-ana-lima'] }),
    ],
    ['retirar um Caso de uma Reunião agendada', (s, sessao) => s.reuniao.retirarCaso(sessao, { reuniaoId: REUNIAO, casoId: NA_REUNIAO })],
    ['cancelar uma Reunião agendada', (s, sessao) => s.reuniao.cancelar(sessao, REUNIAO)],
    ['abrir a discussão de um Caso na Reunião', (s, sessao) => s.reuniao.abrirDiscussao(sessao, { reuniaoId: REUNIAO, casoId: NA_REUNIAO })],
    [
      'salvar o rascunho do Registro do encontro',
      (s, sessao) => s.registro.salvarRascunho(sessao, { casoId: NA_REUNIAO, secoes: { proximosPassos: { texto: 'Rever.' } } }),
    ],
    ['encerrar o Caso na Reunião', (s, sessao) => s.reuniao.encerrarCaso(sessao, { reuniaoId: REUNIAO, casoId: NA_REUNIAO })],
    [
      'marcar um Caso como não discutido',
      (s, sessao) => s.reuniao.marcarNaoDiscutido(sessao, { reuniaoId: REUNIAO, casoId: NA_REUNIAO }),
    ],
    [
      'salvar rascunho da Ata da Reunião',
      (s, sessao) =>
        s.reuniao.salvarAta(sessao, { reuniaoId: REUNIAO, presentes: ['conta-carlos-gomes'], textoGeral: 'Texto do Coordenador.' }),
    ],
    ['encerrar a Reunião', (s, sessao) => s.reuniao.encerrarReuniao(sessao, REUNIAO)],
    [
      'salvar rascunho do PTS',
      (s, sessao) =>
        s.pts.salvarRascunho(sessao, {
          casoId: 'caso-discutido-claudia',
          campos: {
            diagnostico: 'Tentativa do Coordenador.',
            objetivosDoCuidado: '',
            metasEAcoes: '',
            responsabilidades: '',
            avaliacaoERevisao: '',
          },
        }),
    ],
    [
      'salvar PTS definitivo',
      (s, sessao) =>
        s.pts.salvarDefinitivo(sessao, {
          casoId: 'caso-discutido-claudia',
          campos: {
            diagnostico: 'Diagnóstico.',
            objetivosDoCuidado: 'Objetivos.',
            metasEAcoes: 'Metas.',
            responsabilidades: 'Responsabilidades.',
            avaliacaoERevisao: 'Avaliação.',
          },
        }),
    ],
    [
      'marcar notificação de outra Conta como lida',
      (s, sessao) => s.notificacoes.marcarComoLida(sessao, 'demo-ubs-se-agendado-mateus-conta-juliana-souza'),
    ],
  ]

  it.each(ALTERACOES)('%s é recusado com SEM_PERMISSAO, e os Casos ficam como estavam', (_alteracao, alterar) => {
    const servico = criarServicoDeTeste()
    const paulo = entrarComo(servico, PAULO)
    const antes = servico.consulta.casos(paulo)
    const abertos = [RASCUNHO, ENVIADO, EM_ANALISE].map((id) => servico.consulta.abrirCaso(paulo, id))

    expect(alterar(servico, paulo)).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })

    expect(servico.consulta.casos(paulo)).toEqual(antes)
    expect([RASCUNHO, ENVIADO, EM_ANALISE].map((id) => servico.consulta.abrirCaso(paulo, id))).toEqual(abertos)
  })
})

describe('o Caso devolvido', () => {
  it('o Coordenador lê as orientações da Equipe', () => {
    const servico = criarServicoDeTeste()

    expect(servico.consulta.abrirCaso(entrarComo(servico, PAULO), 'caso-devolvido-maria')).toMatchObject({
      ok: true,
      dados: { rotuloDoEstado: 'Devolvida', devolucao: { orientacoes: expect.any(String) } },
    })
  })
})

describe('o Coordenador da RAPS consulta Reuniões e Atas de todas as Regiões (US 23)', () => {
  it('lista Reuniões com filtros por Região, Equipe e estado e abre qualquer Reunião só para leitura', () => {
    const servico = criarServicoDeTeste()
    const paulo = entrarComo(servico, PAULO)

    const lista = servico.consulta.reunioes(paulo)
    expect(lista.ok).toBe(true)
    if (!lista.ok) return
    expect(lista.dados.reunioes).toContainEqual(
      expect.objectContaining({
        reuniaoId: 'reuniao-presencial-mateus',
        regiao: 'Região Norte',
        equipe: 'CAPS Geral Norte',
        estado: 'AGENDADA',
        temAta: false,
      }),
    )

    const filtrada = servico.consulta.reunioes(paulo, { regiaoId: 'regiao-norte', equipeId: 'equipe-caps-ad-norte' })
    expect(filtrada.ok).toBe(true)
    if (!filtrada.ok) return
    expect(filtrada.dados.reunioes.map((r) => r.reuniaoId)).toEqual(['reuniao-presencial-antonio', 'reuniao-remota-valter'])

    expect(servico.consulta.abrirReuniao(paulo, 'reuniao-presencial-mateus')).toMatchObject({
      ok: true,
      dados: {
        reuniaoId: 'reuniao-presencial-mateus',
        regiao: { id: 'regiao-norte', nome: 'Região Norte' },
        equipe: { nome: 'CAPS Geral Norte' },
        casos: [{ casoId: 'caso-reuniao-mateus' }, { casoId: 'caso-reuniao-lucia' }],
      },
    })
    expect(servico.consulta.abrirReuniao(paulo, 'reuniao-inexistente')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })

  it.each([
    ['a Administradora do sistema', 'marta.ribeiro@exemplo.org'],
    ['a Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['o Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['a Matriciadora', 'ana.lima@exemplo.org'],
  ])('%s não consulta a lista nem abre Reunião pela área de consulta', (_quem, email) => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, email)

    expect(servico.consulta.reunioes(sessao)).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
    expect(servico.consulta.abrirReuniao(sessao, 'reuniao-presencial-mateus')).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})
