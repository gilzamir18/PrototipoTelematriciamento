import { describe, expect, it } from 'vitest'
import type { Servico } from '@/servico'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'
import type { InclusaoDeCaso, NovaReuniao } from './area'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte

/** Em análise no CAPS Geral Norte. Hoje: 16/04/2026, 10h. */
const JOSE = 'caso-em-analise-jose' // UBS Centro, eSF Buriti
const MARIA = 'caso-em-analise-maria' // UBS Santa Esperança, eSF Jacarandá

/** Reunião remota do CAPS Geral Norte em 20/04/2026 às 14h, com o José das 14:00 às 15:00. */
const NOVA: NovaReuniao = {
  casoId: JOSE,
  modalidade: 'REMOTO',
  local: '',
  data: '2026-04-20',
  inicio: '14:00',
  composicao: ['conta-ana-lima'],
  caso: {
    horario: '14:00',
    duracaoEmMinutos: 60,
    participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
    objetivos: 'Definir a conduta.',
  },
}

function agendar(servico: Servico, entrada: NovaReuniao = NOVA) {
  const agendada = servico.reuniao.agendarNovaReuniao(entrarComo(servico, CARLOS), entrada)
  if (!agendada.ok) throw new Error(agendada.erro.mensagem)
  return agendada.dados.reuniaoId
}

function inclusao(reuniaoId: string, caso: Partial<InclusaoDeCaso['caso']> = {}, casoId = MARIA): InclusaoDeCaso {
  return {
    casoId,
    reuniaoId,
    caso: {
      horario: '15:00',
      duracaoEmMinutos: 45,
      participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
      objetivos: 'Revisar o plano de cuidado.',
      ...caso,
    },
  }
}

function incluir(servico: Servico, entrada: InclusaoDeCaso, email = CARLOS) {
  return servico.reuniao.incluirCasoNaReuniao(entrarComo(servico, email), entrada)
}

describe('incluir um Caso numa Reunião agendada', () => {
  it('o Caso entra AGUARDANDO no seu horário, passa a REUNIAO_AGENDADA, e o fim previsto vai para o fim do último Caso', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)

    const incluido = incluir(servico, inclusao(reuniaoId))

    expect(incluido).toMatchObject({
      ok: true,
      dados: {
        reuniaoId,
        estado: 'AGENDADA',
        inicio: '14:00',
        fimPrevisto: '15:45',
        avisos: [],
        casos: [
          { casoId: JOSE, horario: '14:00', fim: '15:00' },
          {
            casoId: MARIA,
            horario: '15:00',
            duracaoEmMinutos: 45,
            fim: '15:45',
            situacao: 'AGUARDANDO',
            participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
            objetivos: 'Revisar o plano de cuidado.',
          },
        ],
      },
    })
    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), MARIA)).toMatchObject({
      ok: true,
      dados: { estado: 'REUNIAO_AGENDADA', aba: 'EM_AGENDAMENTO' },
    })
  })
})

function estadoDoCaso(servico: Servico, casoId = MARIA) {
  const aberto = servico.analise.abrirCaso(entrarComo(servico, CARLOS), casoId)
  return aberto.ok ? aberto.dados.estado : aberto.erro.codigo
}

describe('horários dos Casos na mesma Reunião (US 89, 90)', () => {
  it.each<[string, Partial<InclusaoDeCaso['caso']>]>([
    ['começando durante o outro Caso', { horario: '14:30' }],
    ['terminando durante o outro Caso', { horario: '14:00', duracaoEmMinutos: 30 }],
    ['no mesmo horário do outro Caso', { horario: '14:00' }],
  ])('um Caso %s é recusado, e nada muda', (_quando, caso) => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico, { ...NOVA, inicio: '13:00' })

    const recusado = incluir(servico, inclusao(reuniaoId, caso))

    expect(recusado).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { 'caso.horario': expect.stringContaining('das 14:00 às 15:00') } },
    })
    expect(estadoDoCaso(servico)).toBe('EM_ANALISE')
    const agenda = servico.reuniao.agenda(entrarComo(servico, CARLOS))
    expect(agenda.ok && agenda.dados.find((r) => r.reuniaoId === reuniaoId)?.casos.map((c) => c.casoId)).toEqual([JOSE])
  })

  it('um Caso que começa quando o outro termina é aceito', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)

    expect(incluir(servico, inclusao(reuniaoId, { horario: '15:00' }))).toMatchObject({ ok: true })
  })

  it('um Caso antes do outro, sem cruzar, é aceito e a pauta fica na ordem dos horários', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico, { ...NOVA, inicio: '13:00' })

    const incluido = incluir(servico, inclusao(reuniaoId, { horario: '13:00', duracaoEmMinutos: 60 }))

    expect(incluido).toMatchObject({ ok: true, dados: { fimPrevisto: '15:00', casos: [{ casoId: MARIA }, { casoId: JOSE }] } })
  })

  it.each<[string, Partial<InclusaoDeCaso['caso']>, string]>([
    ['horário antes do início da Reunião', { horario: '13:30' }, 'caso.horario'],
    ['duração zero', { duracaoEmMinutos: 0 }, 'caso.duracaoEmMinutos'],
    ['sem objetivos', { objetivos: ' ' }, 'caso.objetivos'],
    [
      '"Outros" marcado sem especificar',
      { participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: '' } },
      'caso.participantes.outros',
    ],
  ])('%s é recusado com as regras do agendamento', (_caso, caso, campo) => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)

    expect(incluir(servico, inclusao(reuniaoId, caso))).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { [campo]: expect.any(String) } },
    })
    expect(estadoDoCaso(servico)).toBe('EM_ANALISE')
  })

  it('um horário que já passou é recusado', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const reuniaoId = agendar(criarServicoDeTeste({ armazenamento }), {
      ...NOVA,
      data: '2026-04-16',
      inicio: '10:30',
      caso: { ...NOVA.caso, horario: '10:30' },
    })
    const meioDia = criarServicoDeTeste({ armazenamento, agora: new Date('2026-04-16T12:00:00-03:00') })

    expect(incluir(meioDia, inclusao(reuniaoId, { horario: '11:30' }))).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { 'caso.horario': 'O horário do Caso já passou. Escolha um horário futuro.' } },
    })
    expect(incluir(meioDia, inclusao(reuniaoId, { horario: '12:30' }))).toMatchObject({ ok: true })
  })
})

const FATIMA = 'caso-em-analise-fatima' // UBS Centro, eSF Aroeira, em análise no CAPS Geral Norte

describe('aviso de conflito com outra Reunião, sem bloqueio (US 91)', () => {
  it('avisa quando um Matriciador da composição tem outro Caso no mesmo intervalo, e o Caso é incluído', () => {
    const servico = criarServicoDeTeste()
    agendar(servico) // Ana Lima com o José, das 14:00 às 15:00
    const outra = agendar(servico, { ...NOVA, casoId: FATIMA, inicio: '14:00', composicao: ['conta-ana-lima', 'conta-tiago-rocha'], caso: { ...NOVA.caso, horario: '16:00' } })

    const incluido = incluir(servico, inclusao(outra, { horario: '14:30' }))

    expect(incluido).toMatchObject({
      ok: true,
      dados: {
        avisos: [{ tipo: 'MATRICIADOR', mensagem: 'Ana Lima já tem outro Caso das 14:00 às 15:00, em outra Reunião (CAPS Geral Norte).' }],
      },
    })
    expect(estadoDoCaso(servico)).toBe('REUNIAO_AGENDADA')
  })

  it('avisa quando a eSF do Caso tem outro Caso no mesmo intervalo, em outra Reunião de outra Equipe', () => {
    const servico = criarServicoDeTeste()
    // Dados de demonstração: o Antônio (eSF Jacarandá) na Reunião do CAPS AD Norte, em 20/04 das 09:00 às 10:00.
    const reuniaoId = agendar(servico, { ...NOVA, inicio: '09:00', composicao: ['conta-tiago-rocha'], caso: { ...NOVA.caso, horario: '10:00' } })

    const incluido = incluir(servico, inclusao(reuniaoId, { horario: '09:15', duracaoEmMinutos: 45 }))

    expect(incluido).toMatchObject({
      ok: true,
      dados: { avisos: [{ tipo: 'ESF', mensagem: 'A eSF Jacarandá já tem outro Caso das 09:00 às 10:00, em outra Reunião de matriciamento.' }] },
    })
  })

  it('a nova Reunião também avisa do Matriciador ocupado em outra Reunião', () => {
    const servico = criarServicoDeTeste()
    agendar(servico)

    const nova = servico.reuniao.agendarNovaReuniao(entrarComo(servico, CARLOS), {
      ...NOVA,
      casoId: FATIMA,
      caso: { ...NOVA.caso, horario: '14:30' },
    })

    expect(nova).toMatchObject({ ok: true, dados: { avisos: [{ tipo: 'MATRICIADOR', mensagem: expect.stringContaining('Ana Lima') }] } })
  })

  it('sem cruzar horários, ou com outra composição e outra eSF, não há aviso', () => {
    const servico = criarServicoDeTeste()
    agendar(servico)
    const outra = agendar(servico, { ...NOVA, casoId: FATIMA, composicao: ['conta-tiago-rocha'], caso: { ...NOVA.caso, horario: '16:00' } })

    expect(incluir(servico, inclusao(outra, { horario: '14:00' }))).toMatchObject({ ok: true, dados: { avisos: [] } })
  })
})

describe('quem inclui e em que Reunião', () => {
  it.each([
    ['a Matriciadora da composição', 'ana.lima@exemplo.org', 'SEM_PERMISSAO'],
    ['a Profissional da UBS do Caso', 'renato.farias@exemplo.org', 'SEM_PERMISSAO'],
    ['o Coordenador da RAPS', 'paulo.mendes@exemplo.org', 'SEM_PERMISSAO'],
    ['a Profissional de Referência de outra Equipe', 'helena.vasconcelos@exemplo.org', 'SEM_PERMISSAO'],
  ])('%s não inclui, e o Caso continua em análise', (_quem, email, codigo) => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)

    expect(incluir(servico, inclusao(reuniaoId), email)).toMatchObject({ ok: false, erro: { codigo } })
    expect(estadoDoCaso(servico)).toBe('EM_ANALISE')
  })

  it('o Caso não entra numa Reunião de outra Equipe', () => {
    const servico = criarServicoDeTeste()

    expect(incluir(servico, inclusao('reuniao-presencial-antonio', { horario: '10:00' }))).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(estadoDoCaso(servico)).toBe('EM_ANALISE')
  })

  it('uma Reunião que não existe não recebe o Caso', () => {
    const servico = criarServicoDeTeste()

    expect(incluir(servico, inclusao('reuniao-inexistente'))).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } })
  })

  it('um Caso que não está em análise não é incluído', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)

    expect(incluir(servico, inclusao(reuniaoId, {}, 'caso-recebido-ana-paiva'))).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
  })

  it('um Caso já agendado não entra numa segunda Reunião', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)
    const outra = agendar(servico, { ...NOVA, casoId: FATIMA, inicio: '16:00', caso: { ...NOVA.caso, horario: '16:00' } })

    expect(incluir(servico, inclusao(outra, { horario: '17:00' }, JOSE))).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA' } })
    expect(incluir(servico, inclusao(reuniaoId, { horario: '15:00' }, JOSE))).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA' } })
  })

  it('as Reuniões em que o Caso pode entrar são as AGENDADAS da Equipe, de hoje em diante', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)

    const reunioes = servico.reuniao.reunioesParaIncluir(entrarComo(servico, CARLOS), MARIA)

    // As de hoje (dados de demonstração: presencial e remota) e a de 20/04, na ordem da data; a do CAPS AD Norte fica de fora.
    expect(reunioes.ok && reunioes.dados.map((r) => r.reuniaoId)).toEqual([
      'reuniao-presencial-mateus',
      'reuniao-remota-beatriz',
      reuniaoId,
    ])
    expect(reunioes.ok && reunioes.dados[2]).toMatchObject({ fimPrevisto: '15:00', casos: [{ casoId: JOSE, horario: '14:00' }] })
    expect(servico.reuniao.reunioesParaIncluir(entrarComo(servico, 'ana.lima@exemplo.org'), MARIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

describe('incluir numa Reunião que já começou', () => {
  const REUNIAO_DE_HOJE = 'reuniao-presencial-mateus' // dados de demonstração: CAPS Geral Norte, hoje às 14h

  it('depois de "Iniciar reunião", o Caso não é incluído e a Reunião sai das opções de inclusão', () => {
    const servico = criarServicoDeTeste()
    servico.reuniao.iniciar(entrarComo(servico, CARLOS), REUNIAO_DE_HOJE)

    expect(incluir(servico, inclusao(REUNIAO_DE_HOJE, { horario: '16:00' }))).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), MARIA)).toMatchObject({ dados: { estado: 'EM_ANALISE' } })
    const opcoes = servico.reuniao.reunioesParaIncluir(entrarComo(servico, CARLOS), MARIA)
    expect(opcoes.ok && opcoes.dados.map((r) => r.reuniaoId)).not.toContain(REUNIAO_DE_HOJE)
  })
})

describe('privacidade entre Casos (US 103)', () => {
  const FABIO = 'fabio.nogueira@exemplo.org' // UBS Centro, eSF Buriti: o José
  const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança: a Maria

  function reuniaoComDuasUbs(servico: Servico) {
    const reuniaoId = agendar(servico)
    const incluido = incluir(servico, inclusao(reuniaoId))
    if (!incluido.ok) throw new Error(incluido.erro.mensagem)
    return reuniaoId
  }

  it('na Agenda, cada UBS vê só o seu Caso, sem o fim previsto que revelaria os outros', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = reuniaoComDuasUbs(servico)

    for (const [email, casoId] of [
      [FABIO, JOSE],
      [JULIANA, MARIA],
    ]) {
      const agenda = servico.reuniao.agenda(entrarComo(servico, email))
      const vista = agenda.ok ? agenda.dados.find((r) => r.reuniaoId === reuniaoId) : undefined
      expect(vista).toMatchObject({ fimPrevisto: null })
      expect(vista?.casos.map((caso) => caso.casoId)).toEqual([casoId])
    }
  })

  it('nos detalhes do agendamento, a UBS vê só o seu Caso', () => {
    const servico = criarServicoDeTeste()
    reuniaoComDuasUbs(servico)

    const detalhes = servico.reuniao.agendamentoDoCaso(entrarComo(servico, JULIANA), MARIA)

    expect(detalhes).toMatchObject({ ok: true, dados: { fimPrevisto: null, casos: [{ casoId: MARIA, horario: '15:00', fim: '15:45' }] } })
    expect(detalhes.ok && detalhes.dados?.casos).toHaveLength(1)
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, JULIANA), JOSE)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('a Equipe da Reunião vê os dois Casos e o fim previsto', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = reuniaoComDuasUbs(servico)

    const agenda = servico.reuniao.agenda(entrarComo(servico, 'ana.lima@exemplo.org'))

    expect(agenda.ok && agenda.dados.find((r) => r.reuniaoId === reuniaoId)).toMatchObject({
      fimPrevisto: '15:45',
      casos: [{ casoId: JOSE, ubs: 'UBS Centro' }, { casoId: MARIA, ubs: 'UBS Santa Esperança' }],
    })
  })
})
