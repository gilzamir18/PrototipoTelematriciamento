import { describe, expect, it } from 'vitest'
import type { Servico } from '@/servico'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'
import type { NovaReuniao } from './area'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora do CAPS Geral Norte
const TIAGO = 'tiago.rocha@exemplo.org' // Matriciador do CAPS Geral Norte
const FABIO = 'fabio.nogueira@exemplo.org' // UBS Centro, eSF Buriti
const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança
const JOSE = 'caso-em-analise-jose' // UBS Centro, eSF Buriti, em análise no CAPS Geral Norte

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
    participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: 'Residente de psiquiatria' },
    objetivos: 'Definir a conduta.',
  },
}

function agendar(servico: Servico) {
  const agendada = servico.reuniao.agendarNovaReuniao(entrarComo(servico, CARLOS), NOVA)
  if (!agendada.ok) throw new Error(agendada.erro.mensagem)
  return agendada.dados.reuniaoId
}

function agendaDe(servico: Servico, email: string) {
  const agenda = servico.reuniao.agenda(entrarComo(servico, email))
  if (!agenda.ok) throw new Error(agenda.erro.mensagem)
  return agenda.dados
}

describe('opções do agendamento', () => {
  it('a composição se escolhe entre os Matriciadores ativos da Equipe, pela categoria profissional', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.opcoesDoAgendamento(entrarComo(servico, CARLOS), JOSE)).toEqual({
      ok: true,
      dados: {
        hoje: '2026-04-16',
        duracaoPadraoEmMinutos: 60,
        matriciadores: [
          { contaId: 'conta-ana-lima', nome: 'Ana Lima', categoriaProfissional: 'Psiquiatra' },
          { contaId: 'conta-tiago-rocha', nome: 'Tiago Rocha', categoriaProfissional: 'Psicóloga(o)' },
        ],
      },
    })
  })

  it('a Matriciadora não abre o agendamento', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.opcoesDoAgendamento(entrarComo(servico, ANA), JOSE)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

describe('Agenda com as Reuniões em que a Conta está envolvida (US 101)', () => {
  it('a Equipe da Reunião vê a Reunião com os Casos, o fim previsto e a composição', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)

    for (const email of [CARLOS, ANA]) {
      expect(agendaDe(servico, email).find((r) => r.reuniaoId === reuniaoId)).toMatchObject({
        estado: 'AGENDADA',
        data: '2026-04-20',
        inicio: '14:00',
        fimPrevisto: '15:00',
        equipe: { nome: 'CAPS Geral Norte' },
        profissionalDeReferencia: { nome: 'Carlos Gomes', categoriaProfissional: 'Psicóloga(o)' },
        composicao: [{ nome: 'Ana Lima', categoriaProfissional: 'Psiquiatra' }],
        casos: [{ casoId: JOSE, ubs: 'UBS Centro', usuarioSus: expect.stringMatching(/^J\.R\.O\. \(\d+ anos\)$/) }],
      })
    }
  })

  it('o Matriciador fora da composição não vê a Reunião', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)

    expect(agendaDe(servico, TIAGO).map((r) => r.reuniaoId)).not.toContain(reuniaoId)
  })

  it('a UBS do Caso vê a Reunião com o seu Caso, sem o fim previsto, e outra UBS não a vê', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = agendar(servico)

    expect(agendaDe(servico, FABIO).find((r) => r.reuniaoId === reuniaoId)).toMatchObject({
      fimPrevisto: null,
      casos: [{ casoId: JOSE, horario: '14:00', fim: '15:00' }],
    })
    expect(agendaDe(servico, JULIANA).map((r) => r.reuniaoId)).not.toContain(reuniaoId)
  })

  it.each([
    ['o Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['o Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não tem Agenda', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.agenda(entrarComo(servico, email))).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })
})

describe('Detalhes do agendamento de matriciamento (US 69, 102)', () => {
  it('a UBS vê a Equipe participante, os participantes da UBS e o horário do seu Caso', () => {
    const servico = criarServicoDeTeste()
    agendar(servico)

    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, FABIO), JOSE)).toMatchObject({
      ok: true,
      dados: {
        modalidade: 'REMOTO',
        local: null,
        data: '2026-04-20',
        fimPrevisto: null,
        profissionalDeReferencia: { nome: 'Carlos Gomes' },
        composicao: [{ nome: 'Ana Lima', categoriaProfissional: 'Psiquiatra' }],
        casos: [
          {
            casoId: JOSE,
            protocolo: expect.stringMatching(/^MAT-\d{4}-0146$/),
            classificacaoDeRisco: 'MEDIO',
            horario: '14:00',
            duracaoEmMinutos: 60,
            fim: '15:00',
            objetivos: 'Definir a conduta.',
            participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: 'Residente de psiquiatria' },
            participantesDaUbs: [{ nome: 'Fábio Nogueira', categoriaProfissional: 'Enfermeira(o)' }],
          },
        ],
      },
    })
  })

  it('um Caso sem Reunião não tem agendamento', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, FABIO), JOSE)).toEqual({ ok: true, dados: null })
  })

  it('quem não vê o Caso não vê o agendamento', () => {
    const servico = criarServicoDeTeste()
    agendar(servico)

    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, JULIANA), JOSE)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})
