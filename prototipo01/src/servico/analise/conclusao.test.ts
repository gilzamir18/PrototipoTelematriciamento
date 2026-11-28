import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora do CAPS Geral Norte
const HELENA = 'helena.vasconcelos@exemplo.org' // Profissional de Referência do CAPS AD Norte
const JULIANA = 'juliana.souza@exemplo.org' // Profissional da UBS Santa Esperança (eSF Ipê)
const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS
const MARTA = 'marta.ribeiro@exemplo.org' // Administradora do sistema

/** Em acompanhamento no CAPS Geral Norte, enviado pela UBS Santa Esperança (eSF Ipê), com Registro e PTS. */
const CLAUDIA = 'caso-discutido-claudia'

const CAMPOS_PTS = {
  diagnostico: 'Tentativa de alteração após conclusão.',
  objetivosDoCuidado: 'Objetivos.',
  metasEAcoes: 'Metas.',
  responsabilidades: 'Responsabilidades.',
  avaliacaoERevisao: 'Avaliação.',
}

describe('concluir o Caso em Acompanhamento (US 136, 137; RF24)', () => {
  it('o Profissional de Referência conclui o Caso: vai a CONCLUIDO com motivo CONCLUIDO, e UBS, Equipe e Coordenador veem a conclusão', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    const concluido = servico.analise.concluir(carlos, CLAUDIA)

    expect(concluido).toMatchObject({
      ok: true,
      dados: {
        casoId: CLAUDIA,
        estado: 'CONCLUIDO',
        motivoDaConclusao: 'CONCLUIDO',
        rotuloDoEstado: 'Concluída',
        aba: 'CONCLUIDAS',
        devolucao: null,
        conclusao: { por: 'Carlos Gomes', em: '2026-04-16T13:00:00.000Z' },
        acoes: { CONCLUIR: { disponivel: false } },
      },
    })

    // Sai de "Em acompanhamento" e entra em "Concluídas" como Concluída.
    const emAcompanhamento = servico.analise.gestaoDoMatriciamento(carlos, { aba: 'EM_ACOMPANHAMENTO' })
    expect(emAcompanhamento.ok && emAcompanhamento.dados.casos.map((c) => c.casoId)).not.toContain(CLAUDIA)
    const concluidas = servico.analise.gestaoDoMatriciamento(carlos, { aba: 'CONCLUIDAS' })
    expect(concluidas.ok && concluidas.dados.casos).toContainEqual(
      expect.objectContaining({ casoId: CLAUDIA, estado: 'CONCLUIDO', rotuloDoEstado: 'Concluída' }),
    )

    // UBS vê o Caso como Concluída, sem próxima ação, com quem concluiu e quando, e lê Registro, Encaminhamentos e PTS.
    const juliana = entrarComo(servico, JULIANA)
    expect(servico.caso.abrirCasoDaUbs(juliana, CLAUDIA)).toMatchObject({
      ok: true,
      dados: {
        estado: 'CONCLUIDO',
        motivoDaConclusao: 'CONCLUIDO',
        rotuloDoEstado: 'Concluída',
        proximaAcao: null,
        devolucao: null,
        conclusao: { por: 'Carlos Gomes', em: '2026-04-16T13:00:00.000Z' },
      },
    })
    expect(servico.caso.casosDaUbs(juliana)).toMatchObject({
      ok: true,
      dados: expect.arrayContaining([
        expect.objectContaining({ casoId: CLAUDIA, rotuloDoEstado: 'Concluída', proximaAcao: null }),
      ]),
    })
    expect(servico.registro.registroDoCaso(juliana, CLAUDIA)).toMatchObject({
      ok: true,
      dados: {
        editavel: false,
        secoes: {
          encaminhamentos: {
            itens: [
              expect.objectContaining({ responsavel: 'APS' }),
              expect.objectContaining({ responsavel: 'COMPARTILHADA' }),
            ],
          },
        },
      },
    })

    // Coordenador da RAPS também vê a conclusão e lê Registro, Encaminhamentos e PTS.
    const paulo = entrarComo(servico, PAULO)
    expect(servico.consulta.abrirCaso(paulo, CLAUDIA)).toMatchObject({
      ok: true,
      dados: {
        estado: 'CONCLUIDO',
        motivoDaConclusao: 'CONCLUIDO',
        rotuloDoEstado: 'Concluída',
        conclusao: { por: 'Carlos Gomes', em: '2026-04-16T13:00:00.000Z' },
      },
    })
    expect(servico.registro.registroDoCaso(paulo, CLAUDIA)).toMatchObject({
      ok: true,
      dados: { editavel: false },
    })
  })

  it('disponibilidade da ação CONCLUIR na tela da Equipe: disponível ao Profissional de Referência em acompanhamento e explicada para o Matriciador', () => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), CLAUDIA)).toMatchObject({
      ok: true,
      dados: { acoes: { CONCLUIR: { disponivel: true } } },
    })
    expect(servico.analise.abrirCaso(entrarComo(servico, ANA), CLAUDIA)).toMatchObject({
      ok: true,
      dados: {
        acoes: {
          CONCLUIR: { disponivel: false, motivo: 'Só o Profissional de Referência da Equipe pode concluir o Caso.' },
        },
      },
    })
    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), 'caso-em-analise-maria')).toMatchObject({
      ok: true,
      dados: {
        acoes: {
          CONCLUIR: { disponivel: false, motivo: 'Disponível só com o Caso em acompanhamento.' },
        },
      },
    })
    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), 'caso-concluido-raimunda')).toMatchObject({
      ok: true,
      dados: {
        acoes: {
          CONCLUIR: { disponivel: false, motivo: expect.stringContaining('concluído') },
        },
      },
    })
  })
})

describe('permissão para concluir o Caso', () => {
  it.each([
    ['a Matriciadora da própria Equipe', ANA],
    ['a Profissional de Referência de outra Equipe', HELENA],
    ['a Profissional da UBS do Caso', JULIANA],
    ['o Coordenador da RAPS', PAULO],
    ['a Administradora do sistema', MARTA],
  ])('%s recebe SEM_PERMISSAO, e o Caso continua em acompanhamento', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.concluir(entrarComo(servico, email), CLAUDIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), CLAUDIA)).toMatchObject({
      ok: true,
      dados: { estado: 'EM_ACOMPANHAMENTO', conclusao: null },
    })
  })

  it('sessão encerrada ou Conta inativa recebe SESSAO_INVALIDA', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, CARLOS)
    servico.autenticacao.sair(sessao)

    expect(servico.analise.concluir(sessao, CLAUDIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })

  it('Caso inexistente recebe NAO_ENCONTRADO', () => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.concluir(entrarComo(servico, CARLOS), 'caso-que-nao-existe')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('só Caso em EM_ACOMPANHAMENTO pode ser concluído', () => {
  it.each([
    ['ENVIADO', 'caso-enviado-raimunda', CARLOS],
    ['EM_ANALISE', 'caso-em-analise-maria', CARLOS],
    ['AGUARDANDO_INFORMACOES', 'caso-aguardando-francisca', CARLOS],
    ['REUNIAO_AGENDADA', 'caso-reuniao-mateus', CARLOS],
    ['CONCLUIDO (concluído)', 'caso-concluido-raimunda', CARLOS],
    ['CONCLUIDO (devolvido)', 'caso-devolvido-maria', HELENA],
  ])('Caso em %s recusa com TRANSICAO_INVALIDA', (_estado, casoId, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.analise.concluir(entrarComo(servico, email), casoId)).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
  })
})

describe('imutabilidade depois de concluir (RF24)', () => {
  it('depois de concluído, o Caso e o PTS ficam só para leitura e nenhuma operação os altera', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)
    const juliana = entrarComo(servico, JULIANA)

    expect(servico.analise.concluir(carlos, CLAUDIA)).toMatchObject({ ok: true })

    // Ações da Análise e Reunião recusam com TRANSICAO_INVALIDA.
    expect(servico.analise.concluir(carlos, CLAUDIA)).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA' } })
    expect(servico.analise.classificar(carlos, { casoId: CLAUDIA, classificacao: 'ALTA' })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
    expect(servico.analise.devolver(carlos, { casoId: CLAUDIA, orientacoes: 'Orientações.' })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
    expect(servico.analise.solicitarInformacoes(carlos, { casoId: CLAUDIA, pergunta: 'Pergunta?' })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
    expect(
      servico.reuniao.agendarNovaReuniao(carlos, {
        casoId: CLAUDIA,
        modalidade: 'PRESENCIAL',
        local: 'Sala do CAPS',
        data: '2026-04-22',
        inicio: '09:00',
        composicao: ['conta-ana-lima'],
        caso: {
          horario: '09:00',
          duracaoEmMinutos: 60,
          participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
          objetivos: 'Tentativa após conclusão.',
        },
      }),
    ).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA' } })

    // Registro continua só para leitura.
    expect(
      servico.registro.salvarRascunho(carlos, { casoId: CLAUDIA, secoes: { proximosPassos: { texto: 'Alteração.' } } }),
    ).toMatchObject({ ok: false, erro: { codigo: 'REGISTRO_SO_PARA_LEITURA' } })

    // PTS passa a só para leitura para Equipe e UBS.
    expect(servico.pts.ptsDoCaso(carlos, CLAUDIA)).toMatchObject({
      ok: true,
      dados: { estadoDoCaso: 'CONCLUIDO', editavel: false },
    })
    for (const sessao of [carlos, juliana]) {
      expect(servico.pts.salvarRascunho(sessao, { casoId: CLAUDIA, campos: CAMPOS_PTS })).toMatchObject({
        ok: false,
        erro: { codigo: 'PTS_SO_PARA_LEITURA' },
      })
      expect(servico.pts.salvarDefinitivo(sessao, { casoId: CLAUDIA, campos: CAMPOS_PTS })).toMatchObject({
        ok: false,
        erro: { codigo: 'PTS_SO_PARA_LEITURA' },
      })
    }
  })

  it('Caso devolvido não traz dados de conclusão normal (conclusao: null)', () => {
    const servico = criarServicoDeTeste()

    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), 'caso-devolvido-maria')).toMatchObject({
      ok: true,
      dados: {
        estado: 'CONCLUIDO',
        motivoDaConclusao: 'DEVOLVIDO',
        conclusao: null,
        devolucao: { orientacoes: expect.any(String) },
      },
    })
  })
})

describe('dados de demonstração: Caso concluído e Caso em acompanhamento com Registro e Encaminhamentos (US 70, 71, 137)', () => {
  it('caso-concluido-raimunda tem conclusão, Registro do encontro com Encaminhamentos pactuados e PTS só para leitura para UBS, Equipe e Coordenador', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)
    const carlos = entrarComo(servico, CARLOS)
    const paulo = entrarComo(servico, PAULO)

    expect(servico.caso.abrirCasoDaUbs(juliana, 'caso-concluido-raimunda')).toMatchObject({
      ok: true,
      dados: {
        estado: 'CONCLUIDO',
        motivoDaConclusao: 'CONCLUIDO',
        rotuloDoEstado: 'Concluída',
        proximaAcao: null,
        devolucao: null,
        conclusao: { por: 'Carlos Gomes', em: expect.any(String) },
      },
    })

    for (const sessao of [juliana, carlos, paulo]) {
      expect(servico.registro.registroDoCaso(sessao, 'caso-concluido-raimunda')).toMatchObject({
        ok: true,
        dados: {
          situacaoDoCaso: 'ENCERRADO',
          editavel: false,
          secoes: {
            encaminhamentos: {
              itens: [
                expect.objectContaining({ responsavel: 'APS', acao: expect.stringMatching(/\S/), prazo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }),
                expect.objectContaining({ responsavel: 'CAPS', acao: expect.stringMatching(/\S/), prazo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }),
                expect.objectContaining({ responsavel: 'COMPARTILHADA', acao: expect.stringMatching(/\S/), prazo: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }),
              ],
            },
          },
        },
      })
      expect(servico.pts.ptsDoCaso(sessao, 'caso-concluido-raimunda')).toMatchObject({
        ok: true,
        dados: { existe: true, situacao: 'DEFINITIVO', editavel: false },
      })
    }
  })

  it('caso-acompanhamento-joao tem Registro do encontro com Encaminhamentos pactuados legível por UBS, CAPS i Norte e Coordenador', () => {
    const servico = criarServicoDeTeste()
    const marcos = entrarComo(servico, 'marcos.pacheco@exemplo.org')

    for (const sessao of [entrarComo(servico, JULIANA), marcos, entrarComo(servico, PAULO)]) {
      expect(servico.registro.registroDoCaso(sessao, 'caso-acompanhamento-joao')).toMatchObject({
        ok: true,
        dados: {
          situacaoDoCaso: 'ENCERRADO',
          editavel: false,
          secoes: {
            encaminhamentos: {
              itens: [
                expect.objectContaining({ responsavel: 'APS', acao: expect.stringMatching(/\S/) }),
                expect.objectContaining({ responsavel: 'COMPARTILHADA', acao: expect.stringMatching(/\S/) }),
              ],
            },
          },
        },
      })
    }
  })
})
