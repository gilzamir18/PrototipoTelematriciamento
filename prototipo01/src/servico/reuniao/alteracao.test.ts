import { describe, expect, it } from 'vitest'
import type { Servico } from '@/servico'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

/**
 * Dados de demonstração usados nos testes:
 * - `reuniao-presencial-antonio`: CAPS AD Norte (Helena Vasconcelos; Fernanda Dias e Gustavo Pires),
 *   em 20/04/2026 às 09:00, com Antônio (09:00–10:00, eSF Jacarandá) e Cícero (10:00–10:45, eSF Aroeira).
 * - `reuniao-presencial-mateus`: CAPS Geral Norte (Carlos Gomes; Ana Lima), hoje (16/04/2026) às 14:00,
 *   com Mateus (14:00–15:00, eSF Ipê) e Lúcia (15:00–15:45, eSF Jacarandá).
 * Hoje nos testes: 16/04/2026 às 10:00 (Brasília).
 */
const REUNIAO_ANTONIO = 'reuniao-presencial-antonio'
const ANTONIO = 'caso-reuniao-antonio'
const CICERO = 'caso-reuniao-cicero'

const REUNIAO_MATEUS = 'reuniao-presencial-mateus'

const HELENA = 'helena.vasconcelos@exemplo.org' // Profissional de Referência do CAPS AD Norte
const FERNANDA = 'fernanda.dias@exemplo.org' // Matriciadora do CAPS AD Norte (na composição)
const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora do CAPS Geral Norte (na composição)
const TIAGO = 'tiago.rocha@exemplo.org' // Matriciador do CAPS Geral Norte (fora da composição)
const JULIANA = 'juliana.souza@exemplo.org' // Profissional da UBS Santa Esperança
const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS
const MARTA = 'marta.ribeiro@exemplo.org' // Administradora do sistema

function agendarOutra(servico: Servico, email: string, data: string, inicio: string, casoId: string, composicao: string[]) {
  const criada = servico.reuniao.agendarNovaReuniao(entrarComo(servico, email), {
    casoId,
    modalidade: 'REMOTO',
    local: '',
    data,
    inicio,
    composicao,
    caso: {
      horario: inicio,
      duracaoEmMinutos: 60,
      participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
      objetivos: 'Discutir o caso.',
    },
  })
  if (!criada.ok) throw new Error(criada.erro.mensagem)
  return criada.dados.reuniaoId
}

describe('opções de alteração da Reunião', () => {
  it('devolve hoje e os Matriciadores ativos da Equipe para o Profissional de Referência', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.opcoesDeAlteracao(entrarComo(servico, CARLOS), REUNIAO_MATEUS)).toEqual({
      ok: true,
      dados: {
        alteravel: true,
        hoje: '2026-04-16',
        duracaoMaximaEmMinutos: 240,
        matriciadores: [
          { contaId: 'conta-ana-lima', nome: 'Ana Lima', categoriaProfissional: 'Psiquiatra' },
          { contaId: 'conta-tiago-rocha', nome: 'Tiago Rocha', categoriaProfissional: 'Psicóloga(o)' },
        ],
      },
    })
  })

  it('deixa de ser alterável depois que a Reunião começa', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)
    servico.reuniao.iniciar(carlos, REUNIAO_MATEUS)

    expect(servico.reuniao.opcoesDeAlteracao(carlos, REUNIAO_MATEUS)).toMatchObject({ ok: true, dados: { alteravel: false } })
  })

  it.each([
    ['a Matriciadora da composição', ANA],
    ['o Matriciador fora da composição', TIAGO],
    ['a Profissional de Referência de outra Equipe', HELENA],
    ['a Profissional da UBS', JULIANA],
    ['o Coordenador da RAPS', PAULO],
    ['a Administradora', MARTA],
  ])('%s não consulta opções de alteração', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.opcoesDeAlteracao(entrarComo(servico, email), REUNIAO_MATEUS)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

describe('reagendar Reunião agendada (US 96)', () => {
  it('muda a data mantendo os horários e durações de todos os Casos no novo dia', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    const reagendada = servico.reuniao.reagendar(helena, { reuniaoId: REUNIAO_ANTONIO, data: '2026-04-24' })

    expect(reagendada).toMatchObject({
      ok: true,
      dados: {
        reuniaoId: REUNIAO_ANTONIO,
        estado: 'AGENDADA',
        data: '2026-04-24',
        inicio: '09:00',
        fimPrevisto: '10:45',
        avisos: [],
        casos: [
          { casoId: ANTONIO, horario: '09:00', duracaoEmMinutos: 60, fim: '10:00' },
          { casoId: CICERO, horario: '10:00', duracaoEmMinutos: 45, fim: '10:45' },
        ],
      },
    })
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, JULIANA), ANTONIO)).toMatchObject({
      ok: true,
      dados: { data: '2026-04-24', casos: [{ casoId: ANTONIO, horario: '09:00', fim: '10:00' }] },
    })
  })

  it('devolve avisos de conflito com outra Reunião no novo dia, sem recusar', () => {
    const servico = criarServicoDeTeste()
    // Outra Reunião no CAPS AD Norte no dia 22/04 às 09:00 com a mesma Matriciadora (Fernanda Dias).
    agendarOutra(servico, HELENA, '2026-04-22', '09:00', 'caso-em-analise-irene', ['conta-fernanda-dias'])

    const reagendada = servico.reuniao.reagendar(entrarComo(servico, HELENA), { reuniaoId: REUNIAO_ANTONIO, data: '2026-04-22' })

    expect(reagendada).toMatchObject({
      ok: true,
      dados: {
        data: '2026-04-22',
        avisos: [expect.objectContaining({ tipo: 'MATRICIADOR', mensagem: expect.stringContaining('Fernanda Dias') })],
      },
    })
  })

  it('recusa data inválida ou no passado, e nada muda', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    expect(servico.reuniao.reagendar(helena, { reuniaoId: REUNIAO_ANTONIO, data: '2026-02-30' })).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { data: expect.any(String) } },
    })
    expect(servico.reuniao.reagendar(helena, { reuniaoId: REUNIAO_ANTONIO, data: '2026-04-15' })).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { data: expect.stringContaining('passado') } },
    })
    expect(servico.reuniao.andamentoDaReuniao(helena, REUNIAO_ANTONIO)).toMatchObject({
      ok: true,
      dados: { reuniao: { data: '2026-04-20' } },
    })
  })

  it('recusa reagendar para hoje quando o horário de início da Reunião já passou', () => {
    // Hoje é 16/04/2026 às 10:00; a Reunião do Antônio começa às 09:00.
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    expect(servico.reuniao.reagendar(helena, { reuniaoId: REUNIAO_ANTONIO, data: '2026-04-16' })).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { data: expect.stringContaining('passou') } },
    })
  })

  it('aceita reagendar para hoje quando o horário ainda está no futuro', () => {
    const servico = criarServicoDeTeste()
    // Reunião futura às 16:00 -> pode ser trazida para hoje (10:00 < 16:00).
    const reuniaoId = agendarOutra(servico, CARLOS, '2026-04-22', '16:00', 'caso-em-analise-jose', ['conta-ana-lima'])

    expect(servico.reuniao.reagendar(entrarComo(servico, CARLOS), { reuniaoId, data: '2026-04-16' })).toMatchObject({
      ok: true,
      dados: { data: '2026-04-16', inicio: '16:00' },
    })
  })

  it('recusa reagendar uma Reunião já iniciada (EM_ANDAMENTO)', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)
    servico.reuniao.iniciar(carlos, REUNIAO_MATEUS)

    expect(servico.reuniao.reagendar(carlos, { reuniaoId: REUNIAO_MATEUS, data: '2026-04-22' })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
  })

  it.each([
    ['a Matriciadora da composição', FERNANDA],
    ['o Profissional de Referência de outra Equipe', CARLOS],
    ['a Profissional da UBS', JULIANA],
    ['o Coordenador da RAPS', PAULO],
    ['a Administradora', MARTA],
  ])('%s não pode reagendar a Reunião', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.reagendar(entrarComo(servico, email), { reuniaoId: REUNIAO_ANTONIO, data: '2026-04-24' })).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('recusa Conta inativada e Reunião inexistente', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico = criarServicoDeTeste({ armazenamento })
    const sessao = entrarComo(servico, HELENA)
    const inativada = servico.contas.inativar(entrarComo(servico, PAULO), 'conta-helena-vasconcelos', { motivo: 'Saiu da equipe.' })
    expect(inativada.ok).toBe(true)

    expect(servico.reuniao.reagendar(sessao, { reuniaoId: REUNIAO_ANTONIO, data: '2026-04-24' })).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
    expect(servico.reuniao.reagendar(entrarComo(servico, CARLOS), { reuniaoId: 'reuniao-inexistente', data: '2026-04-24' })).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('alterar horário ou duração de um Caso (US 97)', () => {
  it('muda o horário e a duração, atualiza o fim previsto e reordena a pauta', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    // Antônio está 09:00–10:00, Cícero 10:00–10:45; move Antônio para 11:00–11:30.
    const alterada = servico.reuniao.alterarHorarioDoCaso(helena, {
      reuniaoId: REUNIAO_ANTONIO,
      casoId: ANTONIO,
      horario: '11:00',
      duracaoEmMinutos: 30,
    })

    expect(alterada).toMatchObject({
      ok: true,
      dados: {
        reuniaoId: REUNIAO_ANTONIO,
        inicio: '09:00',
        fimPrevisto: '11:30',
        avisos: [],
        casos: [
          { casoId: CICERO, horario: '10:00', duracaoEmMinutos: 45, fim: '10:45' },
          { casoId: ANTONIO, horario: '11:00', duracaoEmMinutos: 30, fim: '11:30' },
        ],
      },
    })
  })

  it('permite ajustar a duração do próprio Caso sem acusar sobreposição consigo mesmo', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    const alterada = servico.reuniao.alterarHorarioDoCaso(helena, {
      reuniaoId: REUNIAO_ANTONIO,
      casoId: ANTONIO,
      horario: '09:00',
      duracaoEmMinutos: 45,
    })

    expect(alterada).toMatchObject({
      ok: true,
      dados: {
        casos: [
          { casoId: ANTONIO, horario: '09:00', duracaoEmMinutos: 45, fim: '09:45' },
          { casoId: CICERO, horario: '10:00', duracaoEmMinutos: 45, fim: '10:45' },
        ],
      },
    })
  })

  it('recusa sobreposição com outro Caso da mesma Reunião', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    // Antônio 09:00 com 75 min vai até 10:15, cruzando Cícero (10:00–10:45).
    expect(
      servico.reuniao.alterarHorarioDoCaso(helena, {
        reuniaoId: REUNIAO_ANTONIO,
        casoId: ANTONIO,
        horario: '09:00',
        duracaoEmMinutos: 75,
      }),
    ).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { horario: expect.stringContaining('das 10:00 às 10:45') } },
    })
  })

  it('recusa horário anterior ao início da Reunião, duração fora da faixa, passar da meia-noite ou horário no passado', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    expect(
      servico.reuniao.alterarHorarioDoCaso(helena, {
        reuniaoId: REUNIAO_ANTONIO,
        casoId: ANTONIO,
        horario: '08:30',
        duracaoEmMinutos: 30,
      }),
    ).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { horario: expect.stringContaining('anterior ao início') } },
    })

    expect(
      servico.reuniao.alterarHorarioDoCaso(helena, {
        reuniaoId: REUNIAO_ANTONIO,
        casoId: CICERO,
        horario: '10:00',
        duracaoEmMinutos: 0,
      }),
    ).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { duracaoEmMinutos: expect.stringContaining('1 a 240') } },
    })

    expect(
      servico.reuniao.alterarHorarioDoCaso(helena, {
        reuniaoId: REUNIAO_ANTONIO,
        casoId: CICERO,
        horario: '23:30',
        duracaoEmMinutos: 60,
      }),
    ).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { duracaoEmMinutos: expect.stringContaining('mesmo dia') } },
    })

    // Relógio avançado para 16/04 às 14:30: horário 14:15 na Reunião de hoje já passou.
    const maisTarde = criarServicoDeTeste({ agora: new Date('2026-04-16T14:30:00-03:00') })
    expect(
      maisTarde.reuniao.alterarHorarioDoCaso(entrarComo(maisTarde, CARLOS), {
        reuniaoId: REUNIAO_MATEUS,
        casoId: 'caso-reuniao-mateus',
        horario: '14:15',
        duracaoEmMinutos: 30,
      }),
    ).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { horario: expect.stringContaining('já passou') } },
    })
  })

  it('devolve aviso de conflito com outra Reunião sem recusar', () => {
    const servico = criarServicoDeTeste()
    agendarOutra(servico, HELENA, '2026-04-20', '11:00', 'caso-em-analise-irene', ['conta-fernanda-dias'])

    const alterada = servico.reuniao.alterarHorarioDoCaso(entrarComo(servico, HELENA), {
      reuniaoId: REUNIAO_ANTONIO,
      casoId: CICERO,
      horario: '11:00',
      duracaoEmMinutos: 45,
    })

    expect(alterada).toMatchObject({
      ok: true,
      dados: {
        avisos: [expect.objectContaining({ tipo: 'MATRICIADOR', mensagem: expect.stringContaining('Fernanda Dias') })],
      },
    })
  })

  it('recusa em Reunião já iniciada, Caso fora da Reunião ou sem permissão', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)
    servico.reuniao.iniciar(carlos, REUNIAO_MATEUS)

    expect(
      servico.reuniao.alterarHorarioDoCaso(carlos, {
        reuniaoId: REUNIAO_MATEUS,
        casoId: 'caso-reuniao-mateus',
        horario: '14:00',
        duracaoEmMinutos: 45,
      }),
    ).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' } })

    expect(
      servico.reuniao.alterarHorarioDoCaso(entrarComo(servico, HELENA), {
        reuniaoId: REUNIAO_ANTONIO,
        casoId: 'caso-em-analise-irene',
        horario: '11:00',
        duracaoEmMinutos: 30,
      }),
    ).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } })

    expect(
      servico.reuniao.alterarHorarioDoCaso(entrarComo(servico, FERNANDA), {
        reuniaoId: REUNIAO_ANTONIO,
        casoId: ANTONIO,
        horario: '09:00',
        duracaoEmMinutos: 45,
      }),
    ).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })
})

describe('alterar composição da Reunião (US 98)', () => {
  it('troca os Matriciadores, atualiza Agenda e acesso ao andamento', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    // Reunião do Mateus começa só com Ana Lima; troca para Tiago Rocha (com duplicata deduplicada).
    const alterada = servico.reuniao.alterarComposicao(carlos, {
      reuniaoId: REUNIAO_MATEUS,
      composicao: ['conta-tiago-rocha', 'conta-tiago-rocha'],
    })

    expect(alterada).toMatchObject({
      ok: true,
      dados: {
        reuniaoId: REUNIAO_MATEUS,
        estado: 'AGENDADA',
        avisos: [expect.objectContaining({ tipo: 'ESF', mensagem: expect.stringContaining('eSF Ipê') })],
        composicao: [{ contaId: 'conta-tiago-rocha', nome: 'Tiago Rocha' }],
      },
    })
    // Tiago passa a ver na Agenda e no andamento; Ana sai da Agenda e perde acesso ao andamento.
    const agendaDoTiago = servico.reuniao.agenda(entrarComo(servico, TIAGO))
    expect(agendaDoTiago.ok && agendaDoTiago.dados.map((r) => r.reuniaoId)).toContain(REUNIAO_MATEUS)
    expect(servico.reuniao.andamentoDaReuniao(entrarComo(servico, TIAGO), REUNIAO_MATEUS)).toMatchObject({ ok: true })
    const agendaDaAna = servico.reuniao.agenda(entrarComo(servico, ANA))
    expect(agendaDaAna.ok && agendaDaAna.dados.map((r) => r.reuniaoId)).not.toContain(REUNIAO_MATEUS)
    expect(servico.reuniao.andamentoDaReuniao(entrarComo(servico, ANA), REUNIAO_MATEUS)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    // A UBS vê a nova composição nos detalhes do agendamento.
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, JULIANA), 'caso-reuniao-mateus')).toMatchObject({
      ok: true,
      dados: { composicao: [{ nome: 'Tiago Rocha' }] },
    })
  })

  it('devolve aviso de conflito sem recusar quando o Matriciador incluído já está em outra Reunião no mesmo horário', () => {
    const servico = criarServicoDeTeste()
    // Agenda outra Reunião hoje às 14:30 com o Tiago Rocha no CAPS Geral Norte.
    agendarOutra(servico, CARLOS, '2026-04-16', '14:30', 'caso-em-analise-jose', ['conta-tiago-rocha'])

    const alterada = servico.reuniao.alterarComposicao(entrarComo(servico, CARLOS), {
      reuniaoId: REUNIAO_MATEUS,
      composicao: ['conta-ana-lima', 'conta-tiago-rocha'],
    })

    expect(alterada).toMatchObject({
      ok: true,
      dados: {
        composicao: [{ nome: 'Ana Lima' }, { nome: 'Tiago Rocha' }],
        avisos: expect.arrayContaining([
          expect.objectContaining({ tipo: 'MATRICIADOR', mensagem: expect.stringContaining('Tiago Rocha') }),
        ]),
      },
    })
  })

  it('recusa composição vazia, Matriciador inativo, de outra Equipe ou Conta que não é Matriciador', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    for (const composicao of [[], ['conta-mariana-costa'], ['conta-fernanda-dias'], ['conta-carlos-gomes']]) {
      expect(servico.reuniao.alterarComposicao(carlos, { reuniaoId: REUNIAO_MATEUS, composicao })).toMatchObject({
        ok: false,
        erro: { codigo: 'CAMPOS_INVALIDOS', campos: { composicao: expect.any(String) } },
      })
    }
    expect(servico.reuniao.andamentoDaReuniao(carlos, REUNIAO_MATEUS)).toMatchObject({
      ok: true,
      dados: { reuniao: { composicao: [{ contaId: 'conta-ana-lima' }] } },
    })
  })

  it('recusa em Reunião já iniciada e para quem não é Profissional de Referência da Equipe', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    expect(
      servico.reuniao.alterarComposicao(entrarComo(servico, ANA), { reuniaoId: REUNIAO_MATEUS, composicao: ['conta-tiago-rocha'] }),
    ).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })

    expect(
      servico.reuniao.alterarComposicao(entrarComo(servico, HELENA), { reuniaoId: REUNIAO_MATEUS, composicao: ['conta-tiago-rocha'] }),
    ).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })

    servico.reuniao.iniciar(carlos, REUNIAO_MATEUS)
    expect(
      servico.reuniao.alterarComposicao(carlos, { reuniaoId: REUNIAO_MATEUS, composicao: ['conta-ana-lima', 'conta-tiago-rocha'] }),
    ).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' } })
  })
})

describe('retirar Caso de Reunião agendada (US 99)', () => {
  it('retira um dos Casos: ele volta a EM_ANALISE, a Reunião segue AGENDADA e o horário fica livre', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    const retirada = servico.reuniao.retirarCaso(helena, { reuniaoId: REUNIAO_ANTONIO, casoId: CICERO })

    expect(retirada).toMatchObject({
      ok: true,
      dados: {
        reuniaoId: REUNIAO_ANTONIO,
        estado: 'AGENDADA',
        fimPrevisto: '10:00',
        casos: [{ casoId: ANTONIO, horario: '09:00', fim: '10:00' }],
      },
    })
    // Cícero voltou para Análise e não tem mais agendamento; a UBS Centro não vê mais esta Reunião.
    expect(servico.analise.abrirCaso(helena, CICERO)).toMatchObject({
      ok: true,
      dados: { estado: 'EM_ANALISE', aba: 'EM_ANALISE' },
    })
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, 'luana.prado@exemplo.org'), CICERO)).toEqual({
      ok: true,
      dados: null,
    })
    const agendaDaUbsCentro = servico.reuniao.agenda(entrarComo(servico, 'luana.prado@exemplo.org'))
    expect(agendaDaUbsCentro.ok && agendaDaUbsCentro.dados.map((r) => r.reuniaoId)).not.toContain(REUNIAO_ANTONIO)
    // A UBS Santa Esperança ainda vê o Antônio, e o horário das 10:00 agora pode ser ocupado por outro Caso.
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, JULIANA), ANTONIO)).toMatchObject({
      ok: true,
      dados: { reuniaoId: REUNIAO_ANTONIO },
    })
    expect(
      servico.reuniao.incluirCasoNaReuniao(helena, {
        reuniaoId: REUNIAO_ANTONIO,
        casoId: 'caso-em-analise-irene',
        caso: {
          horario: '10:00',
          duracaoEmMinutos: 45,
          participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
          objetivos: 'Pactuar cuidado da gestante.',
        },
      }),
    ).toMatchObject({ ok: true })
  })

  it('retirar o único Caso cancela a Reunião, devolve o Caso a EM_ANALISE e remove da Agenda', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    servico.reuniao.retirarCaso(helena, { reuniaoId: REUNIAO_ANTONIO, casoId: CICERO })
    const cancelada = servico.reuniao.retirarCaso(helena, { reuniaoId: REUNIAO_ANTONIO, casoId: ANTONIO })

    expect(cancelada).toMatchObject({
      ok: true,
      dados: {
        reuniaoId: REUNIAO_ANTONIO,
        estado: 'CANCELADA',
        rotuloDoEstado: 'Cancelada',
        fimPrevisto: null,
        casos: [],
      },
    })
    expect(servico.analise.abrirCaso(helena, ANTONIO)).toMatchObject({
      ok: true,
      dados: { estado: 'EM_ANALISE', aba: 'EM_ANALISE' },
    })
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, JULIANA), ANTONIO)).toEqual({ ok: true, dados: null })
    const agenda = servico.reuniao.agenda(helena)
    expect(agenda.ok && agenda.dados.map((r) => r.reuniaoId)).not.toContain(REUNIAO_ANTONIO)
    // Não gera mais conflito de horário para outro agendamento no mesmo dia/hora.
    const nova = servico.reuniao.agendarNovaReuniao(helena, {
      casoId: 'caso-em-analise-irene',
      modalidade: 'REMOTO',
      local: '',
      data: '2026-04-20',
      inicio: '09:00',
      composicao: ['conta-fernanda-dias'],
      caso: {
        horario: '09:00',
        duracaoEmMinutos: 60,
        participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
        objetivos: 'Discutir o caso.',
      },
    })
    expect(nova).toMatchObject({ ok: true, dados: { avisos: [] } })
  })

  it('recusa em Reunião já iniciada ou cancelada, Caso ausente ou sem permissão', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    expect(
      servico.reuniao.retirarCaso(entrarComo(servico, HELENA), { reuniaoId: REUNIAO_ANTONIO, casoId: 'caso-em-analise-irene' }),
    ).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } })

    expect(
      servico.reuniao.retirarCaso(entrarComo(servico, FERNANDA), { reuniaoId: REUNIAO_ANTONIO, casoId: ANTONIO }),
    ).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })

    servico.reuniao.iniciar(carlos, REUNIAO_MATEUS)
    expect(
      servico.reuniao.retirarCaso(carlos, { reuniaoId: REUNIAO_MATEUS, casoId: 'caso-reuniao-mateus' }),
    ).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' } })
  })
})

describe('cancelar Reunião agendada (US 100)', () => {
  it('marca a Reunião como CANCELADA, devolve todos os Casos a EM_ANALISE e tira a Reunião da Agenda', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    const cancelada = servico.reuniao.cancelar(helena, REUNIAO_ANTONIO)

    expect(cancelada).toMatchObject({
      ok: true,
      dados: {
        reuniaoId: REUNIAO_ANTONIO,
        estado: 'CANCELADA',
        rotuloDoEstado: 'Cancelada',
        fimPrevisto: null,
        casos: [],
      },
    })
    for (const casoId of [ANTONIO, CICERO]) {
      expect(servico.analise.abrirCaso(helena, casoId)).toMatchObject({
        ok: true,
        dados: { estado: 'EM_ANALISE', aba: 'EM_ANALISE' },
      })
    }
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, JULIANA), ANTONIO)).toEqual({ ok: true, dados: null })
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, 'luana.prado@exemplo.org'), CICERO)).toEqual({
      ok: true,
      dados: null,
    })
    for (const email of [HELENA, FERNANDA, JULIANA, 'luana.prado@exemplo.org']) {
      const agenda = servico.reuniao.agenda(entrarComo(servico, email))
      expect(agenda.ok && agenda.dados.map((r) => r.reuniaoId)).not.toContain(REUNIAO_ANTONIO)
    }
    expect(servico.reuniao.reunioesParaIncluir(helena, 'caso-em-analise-irene')).toEqual({ ok: true, dados: [] })
  })

  it('depois de cancelada, todas as operações de alteração e o início são recusados', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)
    servico.reuniao.cancelar(helena, REUNIAO_ANTONIO)

    expect(servico.reuniao.reagendar(helena, { reuniaoId: REUNIAO_ANTONIO, data: '2026-04-25' })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
    expect(
      servico.reuniao.alterarHorarioDoCaso(helena, { reuniaoId: REUNIAO_ANTONIO, casoId: ANTONIO, horario: '09:00', duracaoEmMinutos: 30 }),
    ).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' } })
    expect(servico.reuniao.alterarComposicao(helena, { reuniaoId: REUNIAO_ANTONIO, composicao: ['conta-fernanda-dias'] })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
    expect(servico.reuniao.retirarCaso(helena, { reuniaoId: REUNIAO_ANTONIO, casoId: ANTONIO })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
    expect(servico.reuniao.cancelar(helena, REUNIAO_ANTONIO)).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
    expect(servico.reuniao.iniciar(helena, REUNIAO_ANTONIO)).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
  })

  it('recusa cancelar Reunião já iniciada e para quem não é Profissional de Referência da Equipe', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    for (const email of [FERNANDA, CARLOS, JULIANA, PAULO, MARTA]) {
      expect(servico.reuniao.cancelar(entrarComo(servico, email), REUNIAO_ANTONIO)).toMatchObject({
        ok: false,
        erro: { codigo: 'SEM_PERMISSAO' },
      })
    }
    expect(servico.reuniao.cancelar(carlos, 'reuniao-inexistente')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })

    servico.reuniao.iniciar(carlos, REUNIAO_MATEUS)
    expect(servico.reuniao.cancelar(carlos, REUNIAO_MATEUS)).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' },
    })
  })
})
