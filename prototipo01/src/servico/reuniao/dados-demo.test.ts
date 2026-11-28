import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const ANTONIO = 'caso-reuniao-antonio' // UBS Santa Esperança, eSF Jacarandá, CAPS AD Norte
const CICERO = 'caso-reuniao-cicero' // UBS Centro, eSF Aroeira, CAPS AD Norte
const IRENE = 'caso-em-analise-irene' // UBS Centro, eSF Buriti, CAPS AD Norte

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
      expect(agenda).toMatchObject({ ok: true, dados: [{ fimPrevisto: '10:45', casos: [{ casoId: ANTONIO }, { casoId: CICERO }] }] })
    }
  })

  it('o Caso continua em agendamento para a Equipe e pode ser lido por ela', () => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.abrirCaso(entrarComo(servico, 'helena.vasconcelos@exemplo.org'), ANTONIO)).toMatchObject({
      ok: true,
      dados: { estado: 'REUNIAO_AGENDADA', aba: 'EM_AGENDAMENTO' },
    })
  })

  it('a Reunião tem Casos de 2 UBS, e cada UBS vê só o seu', () => {
    const servico = criarServicoDeTeste()

    for (const [email, casoId] of [
      ['juliana.souza@exemplo.org', ANTONIO],
      ['luana.prado@exemplo.org', CICERO],
    ]) {
      const agenda = servico.reuniao.agenda(entrarComo(servico, email))
      if (!agenda.ok) throw new Error(agenda.erro.mensagem)
      const reuniao = agenda.dados.find((r) => r.reuniaoId === 'reuniao-presencial-antonio')
      expect(reuniao).toMatchObject({ fimPrevisto: null })
      expect(reuniao?.casos.map((caso) => caso.casoId)).toEqual([casoId])
    }
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, 'luana.prado@exemplo.org'), CICERO)).toMatchObject({
      ok: true,
      dados: { casos: [{ casoId: CICERO, horario: '10:00', fim: '10:45', participantesDaUbs: [{ nome: 'Luana Prado' }] }] },
    })
  })

  it('a Equipe do CAPS AD Norte tem um Caso em análise para incluir na Reunião agendada', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, 'helena.vasconcelos@exemplo.org')

    expect(servico.analise.abrirCaso(helena, IRENE)).toMatchObject({ ok: true, dados: { estado: 'EM_ANALISE' } })
    expect(servico.reuniao.reunioesParaIncluir(helena, IRENE)).toMatchObject({
      ok: true,
      dados: [{ reuniaoId: 'reuniao-presencial-antonio', fimPrevisto: '10:45' }],
    })
  })

  it('há uma Reunião cancelada de demonstração fora da Agenda e com o Caso de volta em Análise', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, 'helena.vasconcelos@exemplo.org')

    expect(servico.reuniao.andamentoDaReuniao(helena, 'reuniao-remota-valter')).toMatchObject({
      ok: true,
      dados: { reuniao: { estado: 'CANCELADA', rotuloDoEstado: 'Cancelada', fimPrevisto: null, casos: [] } },
    })
    const agenda = servico.reuniao.agenda(helena)
    expect(agenda.ok && agenda.dados.map((r) => r.reuniaoId)).not.toContain('reuniao-remota-valter')
    expect(servico.analise.abrirCaso(helena, 'caso-em-analise-valter')).toMatchObject({
      ok: true,
      dados: { estado: 'EM_ANALISE', protocolo: 'MAT-2026-0136' },
    })
  })
})
