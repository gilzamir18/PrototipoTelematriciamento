import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

describe('dados de demonstração do andamento', () => {
  it('há uma Reunião presencial hoje, agendada, que a Equipe pode iniciar, com dois Casos aguardando', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.andamentoDaReuniao(entrarComo(servico, 'ana.lima@exemplo.org'), 'reuniao-presencial-mateus')).toMatchObject({
      ok: true,
      dados: {
        iniciar: { disponivel: true },
        reuniao: {
          estado: 'AGENDADA',
          modalidade: 'PRESENCIAL',
          data: '2026-04-16',
          inicio: '14:00',
          fimPrevisto: '15:45',
          equipe: { nome: 'CAPS Geral Norte' },
          composicao: [{ nome: 'Ana Lima' }],
          casos: [
            { casoId: 'caso-reuniao-mateus', protocolo: 'MAT-2026-0139', usuarioSus: 'M.S. (37 anos)', situacao: 'AGUARDANDO' },
            { casoId: 'caso-reuniao-lucia', protocolo: 'MAT-2026-0140', situacao: 'AGUARDANDO' },
          ],
        },
      },
    })
  })

  it('os Casos estão com a Reunião agendada, e a UBS Santa Esperança vê o agendamento', () => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.abrirCaso(entrarComo(servico, 'carlos.gomes@exemplo.org'), 'caso-reuniao-lucia')).toMatchObject({
      ok: true,
      dados: { estado: 'REUNIAO_AGENDADA' },
    })
    expect(servico.reuniao.agendamentoDoCaso(entrarComo(servico, 'juliana.souza@exemplo.org'), 'caso-reuniao-mateus')).toMatchObject({
      ok: true,
      dados: { estado: 'AGENDADA', local: 'Sala de reuniões do CAPS Geral Norte', casos: [{ participantesDaUbs: [{ nome: 'Juliana Souza' }] }] },
    })
  })

  it('nenhum protocolo se repete entre os Casos de demonstração de todas as áreas', () => {
    const servico = criarServicoDeTeste()
    const consulta = servico.consulta.casos(entrarComo(servico, 'paulo.mendes@exemplo.org'))
    if (!consulta.ok) throw new Error(consulta.erro.mensagem)

    const protocolos = consulta.dados.casos.map((caso) => caso.protocolo).filter((protocolo) => protocolo !== null)

    expect(protocolos.length).toBeGreaterThan(15)
    expect(new Set(protocolos).size).toBe(protocolos.length)
  })
})
