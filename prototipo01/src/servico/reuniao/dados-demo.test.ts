import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const ANTONIO = 'caso-reuniao-antonio' // UBS Santa Esperança, eSF Jacarandá, CAPS AD Norte

describe('dados de demonstração da Reunião', () => {
  it('o Caso "Reunião agendada" da UBS Santa Esperança está numa Reunião presencial AGENDADA do CAPS AD Norte', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, 'juliana.souza@exemplo.org'), ANTONIO)).toMatchObject({
      ok: true,
      dados: {
        estado: 'AGENDADA',
        modalidade: 'PRESENCIAL',
        local: expect.stringContaining('UBS Santa Esperança'),
        data: '2026-04-20',
        equipe: { nome: 'CAPS AD Norte' },
        profissionalDeReferencia: { nome: 'Helena Vasconcelos' },
        composicao: [{ nome: 'Fernanda Dias' }, { nome: 'Gustavo Pires' }],
        casos: [{ casoId: ANTONIO, situacao: 'AGUARDANDO', participantesDaUbs: [{ nome: 'Renato Farias' }] }],
      },
    })
  })

  it('a Reunião aparece na Agenda da Profissional de Referência e dos Matriciadores da composição', () => {
    const servico = criarServicoDeTeste()

    for (const email of ['helena.vasconcelos@exemplo.org', 'fernanda.dias@exemplo.org', 'gustavo.pires@exemplo.org']) {
      const agenda = servico.reuniao.agenda(entrarComo(servico, email))
      expect(agenda).toMatchObject({ ok: true, dados: [{ casos: [{ casoId: ANTONIO }] }] })
    }
  })

  it('o Caso continua em agendamento para a Equipe e pode ser lido por ela', () => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.abrirCaso(entrarComo(servico, 'helena.vasconcelos@exemplo.org'), ANTONIO)).toMatchObject({
      ok: true,
      dados: { estado: 'REUNIAO_AGENDADA', aba: 'EM_AGENDAMENTO' },
    })
  })
})
