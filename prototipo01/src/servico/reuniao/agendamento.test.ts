import { describe, expect, it } from 'vitest'
import type { Servico } from '@/servico'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'
import type { NovaReuniao } from './area'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte

/** Em análise no CAPS Geral Norte, da UBS Centro (eSF Buriti, Fábio Nogueira). Hoje: 16/04/2026, 10h. */
const JOSE = 'caso-em-analise-jose'

function novaReuniao(mudancas: Partial<NovaReuniao> = {}, caso: Partial<NovaReuniao['caso']> = {}): NovaReuniao {
  return {
    casoId: JOSE,
    modalidade: 'REMOTO',
    local: '',
    data: '2026-04-20',
    inicio: '14:00',
    composicao: ['conta-ana-lima', 'conta-tiago-rocha'],
    ...mudancas,
    caso: {
      horario: '14:30',
      duracaoEmMinutos: 60,
      participantes: { equipeDaUbs: true, usuario: false, familia: true, outros: null },
      objetivos: 'Definir a conduta e articular o cuidado com a RAPS.',
      ...caso,
    },
  }
}

function agendar(servico: Servico, email = CARLOS, entrada = novaReuniao()) {
  return servico.reuniao.agendarNovaReuniao(entrarComo(servico, email), entrada)
}

describe('agendar nova Reunião com um Caso', () => {
  it('o Profissional de Referência cria a Reunião AGENDADA, e o Caso passa a REUNIAO_AGENDADA', () => {
    const servico = criarServicoDeTeste()

    const agendada = agendar(servico)

    expect(agendada).toMatchObject({
      ok: true,
      dados: {
        estado: 'AGENDADA',
        modalidade: 'REMOTO',
        data: '2026-04-20',
        inicio: '14:00',
        fimPrevisto: '15:30',
        equipe: { nome: 'CAPS Geral Norte' },
        composicao: [
          { nome: 'Ana Lima', categoriaProfissional: 'Psiquiatra' },
          { nome: 'Tiago Rocha', categoriaProfissional: 'Psicóloga(o)' },
        ],
        casos: [
          {
            casoId: JOSE,
            horario: '14:30',
            duracaoEmMinutos: 60,
            fim: '15:30',
            situacao: 'AGUARDANDO',
            participantes: { equipeDaUbs: true, usuario: false, familia: true, outros: null },
            objetivos: 'Definir a conduta e articular o cuidado com a RAPS.',
          },
        ],
      },
    })
    const caso = servico.analise.abrirCaso(entrarComo(servico, CARLOS), JOSE)
    expect(caso).toMatchObject({ ok: true, dados: { estado: 'REUNIAO_AGENDADA', aba: 'EM_AGENDAMENTO' } })
    expect(servico.caso.casosDaUbs(entrarComo(servico, 'fabio.nogueira@exemplo.org'))).toMatchObject({
      ok: true,
      dados: expect.arrayContaining([expect.objectContaining({ casoId: JOSE, rotuloDoEstado: 'Reunião agendada' })]),
    })
  })
})

function estadoDoCaso(servico: Servico, casoId = JOSE) {
  const aberto = servico.analise.abrirCaso(entrarComo(servico, CARLOS), casoId)
  return aberto.ok ? aberto.dados.estado : aberto.erro.codigo
}

describe('quem agenda', () => {
  it.each([
    ['a Matriciadora da Equipe', 'ana.lima@exemplo.org', 'SEM_PERMISSAO'],
    ['o Profissional da UBS do Caso', 'fabio.nogueira@exemplo.org', 'SEM_PERMISSAO'],
    ['o Coordenador da RAPS', 'paulo.mendes@exemplo.org', 'SEM_PERMISSAO'],
    ['a Profissional de Referência de outra Equipe', 'helena.vasconcelos@exemplo.org', 'SEM_PERMISSAO'],
  ])('%s não agenda, e o Caso continua em análise', (_quem, email, codigo) => {
    const servico = criarServicoDeTeste()

    expect(agendar(servico, email)).toMatchObject({ ok: false, erro: { codigo } })
    expect(estadoDoCaso(servico)).toBe('EM_ANALISE')
  })

  it('a Matriciadora removida da Equipe perde a sessão', () => {
    const servico = criarServicoDeTeste()
    const sessaoDoTiago = entrarComo(servico, 'tiago.rocha@exemplo.org')
    servico.equipe.removerMatriciador(entrarComo(servico, CARLOS), 'conta-tiago-rocha')

    expect(servico.reuniao.agendarNovaReuniao(sessaoDoTiago, novaReuniao())).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })

  it('um Caso que não está em análise não é agendado', () => {
    const servico = criarServicoDeTeste()

    expect(agendar(servico, CARLOS, novaReuniao({ casoId: 'caso-recebido-ana-paiva' }))).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
  })

  it('um Caso já agendado não entra numa segunda Reunião', () => {
    const servico = criarServicoDeTeste()
    agendar(servico)

    expect(agendar(servico)).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA' } })
  })
})

describe('validações da nova Reunião', () => {
  it.each<[string, Partial<NovaReuniao>, Partial<NovaReuniao['caso']>, string]>([
    ['sem modalidade', { modalidade: null }, {}, 'modalidade'],
    ['presencial sem local (RF19)', { modalidade: 'PRESENCIAL', local: '  ' }, {}, 'local'],
    ['data inválida', { data: '2026-02-30' }, {}, 'data'],
    ['data já passada', { data: '2026-04-15' }, {}, 'data'],
    ['início já passado no dia de hoje', { data: '2026-04-16', inicio: '09:30' }, { horario: '09:30' }, 'inicio'],
    ['início inválido', { inicio: '25:00' }, {}, 'inicio'],
    ['sem Matriciador na composição', { composicao: [] }, {}, 'composicao'],
    ['Matriciador de outra Equipe', { composicao: ['conta-fernanda-dias'] }, {}, 'composicao'],
    ['Matriciadora removida da Equipe', { composicao: ['conta-mariana-costa'] }, {}, 'composicao'],
    ['o Profissional de Referência na composição', { composicao: ['conta-carlos-gomes'] }, {}, 'composicao'],
    ['horário do Caso antes do início', {}, { horario: '13:30' }, 'caso.horario'],
    ['horário do Caso inválido', {}, { horario: '14h' }, 'caso.horario'],
    ['duração zero', {}, { duracaoEmMinutos: 0 }, 'caso.duracaoEmMinutos'],
    ['duração fracionada', {}, { duracaoEmMinutos: 12.5 }, 'caso.duracaoEmMinutos'],
    ['discussão que passa da meia-noite', { inicio: '23:00' }, { horario: '23:30', duracaoEmMinutos: 60 }, 'caso.duracaoEmMinutos'],
    ['sem objetivos', {}, { objetivos: '   ' }, 'caso.objetivos'],
    ['objetivos com mais de 500 caracteres', {}, { objetivos: 'a'.repeat(501) }, 'caso.objetivos'],
    [
      '"Outros" marcado sem especificar',
      {},
      { participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: ' ' } },
      'caso.participantes.outros',
    ],
  ])('%s é recusado, e nada muda', (_caso, mudancas, doCaso, campo) => {
    const servico = criarServicoDeTeste()

    const recusado = agendar(servico, CARLOS, novaReuniao(mudancas, doCaso))

    expect(recusado).toMatchObject({ ok: false, erro: { codigo: 'CAMPOS_INVALIDOS', campos: { [campo]: expect.any(String) } } })
    expect(estadoDoCaso(servico)).toBe('EM_ANALISE')
  })

  it('a mensagem diz todos os campos que faltam (RNF04)', () => {
    const servico = criarServicoDeTeste()

    const recusado = agendar(servico, CARLOS, novaReuniao({ modalidade: 'PRESENCIAL', composicao: [] }, { objetivos: '' }))

    expect(recusado.ok).toBe(false)
    if (recusado.ok) return
    expect(Object.keys(recusado.erro.campos ?? {})).toEqual(['local', 'composicao', 'caso.objetivos'])
  })

  it('presencial com local e horário do Caso igual ao início, ainda hoje, é aceito', () => {
    const servico = criarServicoDeTeste()

    const agendada = agendar(
      servico,
      CARLOS,
      novaReuniao({ modalidade: 'PRESENCIAL', local: 'Sala de reuniões da UBS Centro', data: '2026-04-16', inicio: '10:30' }, { horario: '10:30' }),
    )

    expect(agendada).toMatchObject({
      ok: true,
      dados: { modalidade: 'PRESENCIAL', local: 'Sala de reuniões da UBS Centro', fimPrevisto: '11:30' },
    })
  })

  it('no remoto, o local fica vazio: a sala é a da plataforma', () => {
    const servico = criarServicoDeTeste()

    expect(agendar(servico, CARLOS, novaReuniao({ local: 'qualquer' }))).toMatchObject({ ok: true, dados: { local: null } })
  })
})
