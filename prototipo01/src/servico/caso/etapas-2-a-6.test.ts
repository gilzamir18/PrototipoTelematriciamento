import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê (Região Norte)

function novoRascunho(servico: ReturnType<typeof criarServicoDeTeste>, email = JULIANA) {
  const salvo = servico.caso.salvarIdentificacao(entrarComo(servico, email), { identificacao: {} })
  if (!salvo.ok) throw new Error(salvo.erro.mensagem)
  return salvo.dados.casoId
}

describe('etapa 2 "Contextualização do caso"', () => {
  it('vazia: salva o rascunho e lista os 6 obrigatórios, inclusive os 3 do grupo "Problema apresentado"', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), {
      casoId,
      etapa: 'contextualizacao',
      dados: {},
    })

    expect(salvo).toEqual({
      ok: true,
      dados: {
        casoId,
        pendencias: {
          pessoa: 'Descreva as Informações sobre a pessoa.',
          familia: 'Descreva as Informações sobre a família.',
          ambiente: 'Descreva as Informações sobre o ambiente.',
          problemaNasPalavrasDaPessoa: 'Problema apresentado: descreva nas palavras da pessoa (usuário[a]).',
          problemaNaVisaoFamiliar: 'Problema apresentado: descreva a visão familiar.',
          problemaNaOpiniaoDaEsf: 'Problema apresentado: registre a opinião da equipe (profissionais da UBS).',
        },
        alteradoEm: '2026-04-16T13:00:00.000Z',
      },
    })
  })
})

const CONTEXTUALIZACAO_COMPLETA = {
  pessoa: 'Mulher de 32 anos, desempregada.',
  familia: 'Mora com a mãe e dois filhos.',
  ambiente: 'Área com pouca iluminação.',
  problemaNasPalavrasDaPessoa: 'Bebo para dormir.',
  problemaNaVisaoFamiliar: 'A mãe acha que ela está sem vontade de nada.',
  problemaNaOpiniaoDaEsf: 'Hipótese de depressão com uso nocivo de álcool.',
}

describe('etapa 2: obrigatoriedade', () => {
  it('completa: sem pendências e a etapa 2 fica concluída', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(sessao, { casoId, etapa: 'contextualizacao', dados: CONTEXTUALIZACAO_COMPLETA })

    expect(salvo).toMatchObject({ ok: true, dados: { pendencias: {} } })
    expect(servico.caso.abrirSolicitacao(sessao, casoId)).toMatchObject({
      dados: { etapas: [{}, { numero: 2, titulo: 'Contextualização do caso', concluida: true, pendencias: {} }, {}, {}, {}, {}] },
    })
  })

  it('o grupo "Problema apresentado no atendimento" exige os três campos: faltando um, a etapa não conclui', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(sessao, {
      casoId,
      etapa: 'contextualizacao',
      dados: { ...CONTEXTUALIZACAO_COMPLETA, problemaNaVisaoFamiliar: '   ' },
    })

    expect(salvo).toMatchObject({
      ok: true,
      dados: { pendencias: { problemaNaVisaoFamiliar: 'Problema apresentado: descreva a visão familiar.' } },
    })
    if (salvo.ok) expect(Object.keys(salvo.dados.pendencias)).toHaveLength(1)
    expect(servico.caso.abrirSolicitacao(sessao, casoId)).toMatchObject({
      dados: { etapas: [{}, { numero: 2, concluida: false }, {}, {}, {}, {}] },
    })
  })
})

describe('etapa 3 "História e intervenções": obrigatoriedade', () => {
  it('vazia: lista os 6 obrigatórios', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), { casoId, etapa: 'historia', dados: {} })

    expect(salvo).toMatchObject({
      ok: true,
      dados: {
        pendencias: {
          inicioDoProblema: 'Informe o Início do problema.',
          fatorDesencadeante: 'Descreva o Fator desencadeante.',
          manifestacoesSintomaticas: 'Descreva as Manifestações sintomáticas.',
          evolucao: 'Descreva a Evolução do problema.',
          intervencoesRealizadas: 'Descreva as Intervenções biológicas ou psicossociais realizadas.',
          compartilhamento: 'Descreva o Compartilhamento do caso.',
        },
      },
    })
  })

  it('completa, com o Início do problema hoje: sem pendências', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), {
      casoId,
      etapa: 'historia',
      dados: {
        inicioDoProblema: '2026-04-16',
        fatorDesencadeante: 'Separação.',
        manifestacoesSintomaticas: 'Insônia.',
        evolucao: 'Piora.',
        intervencoesRealizadas: 'Consultas.',
        compartilhamento: 'eMulti.',
      },
    })

    expect(salvo).toMatchObject({ ok: true, dados: { pendencias: {} } })
  })
})

describe('etapa 4 "Família e território": obrigatoriedade', () => {
  it('vazia: lista os 3 obrigatórios; Fatores de proteção e de risco é opcional', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), {
      casoId,
      etapa: 'familiaETerritorio',
      dados: {},
    })

    expect(salvo).toMatchObject({
      ok: true,
      dados: {
        pendencias: {
          configuracaoFamiliar: 'Descreva a Configuração familiar.',
          redeDeApoio: 'Descreva a Rede de apoio.',
          condicoesDoTerritorio: 'Descreva as Condições do território e ambiente de vida.',
        },
      },
    })
    if (salvo.ok) expect(Object.keys(salvo.dados.pendencias)).toHaveLength(3)
  })
})

const AVALIACAO_COMPLETA = {
  visaoDaEsf: 'Sofrimento psíquico importante.',
  necessidadesDeApoio: ['DISCUSSAO_CLINICA' as const],
  objetivos: 'Construir o PTS.',
  sintese: 'Foco na abordagem familiar.',
}

describe('etapa 5 "Avaliação da equipe": obrigatoriedade', () => {
  it('vazia: lista os 4 obrigatórios; Impactos é opcional', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), { casoId, etapa: 'avaliacao', dados: {} })

    expect(salvo).toEqual({
      ok: true,
      dados: expect.objectContaining({
        pendencias: {
          visaoDaEsf: 'Descreva a Análise da equipe sobre o caso.',
          necessidadesDeApoio: 'Marque pelo menos uma das Principais necessidades de apoio da equipe.',
          objetivos: 'Descreva os Objetivos esperados com o apoio matricial.',
          sintese: 'Descreva a Síntese da situação e foco da discussão com a equipe matriciadora.',
        },
      }),
    })
  })

  it('uma necessidade de apoio basta', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), {
      casoId,
      etapa: 'avaliacao',
      dados: AVALIACAO_COMPLETA,
    })

    expect(salvo).toMatchObject({ ok: true, dados: { pendencias: {} } })
  })

  it('"Outra" marcada exige o texto', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), {
      casoId,
      etapa: 'avaliacao',
      dados: { ...AVALIACAO_COMPLETA, necessidadesDeApoio: ['OUTRA'], outraNecessidade: ' ' },
    })

    expect(salvo).toEqual({
      ok: true,
      dados: expect.objectContaining({
        pendencias: { outraNecessidade: 'Especifique a outra necessidade de apoio.' },
      }),
    })
  })

  it('"Outra" com o texto conclui a etapa; desmarcar "Outra" descarta o texto', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const casoId = novoRascunho(servico)

    const comOutra = servico.caso.salvarEtapa(sessao, {
      casoId,
      etapa: 'avaliacao',
      dados: { ...AVALIACAO_COMPLETA, necessidadesDeApoio: ['OUTRA'], outraNecessidade: 'Apoio jurídico.' },
    })
    expect(comOutra).toMatchObject({ ok: true, dados: { pendencias: {} } })

    servico.caso.salvarEtapa(sessao, { casoId, etapa: 'avaliacao', dados: { necessidadesDeApoio: ['MANEJO_DE_CRISE'] } })

    expect(servico.caso.abrirSolicitacao(sessao, casoId)).toMatchObject({
      dados: { avaliacao: { necessidadesDeApoio: ['MANEJO_DE_CRISE'], outraNecessidade: '' } },
    })
  })
})

describe('etapa 6 "Participação e envio": obrigatoriedade', () => {
  it('vazia: as duas participações e a confirmação; Observações é opcional', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), { casoId, etapa: 'participacao', dados: {} })

    expect(salvo).toEqual({
      ok: true,
      dados: expect.objectContaining({
        pendencias: {
          participacaoDaPessoa: 'Responda sobre a Participação da pessoa (usuário[a]).',
          participacaoDaFamilia: 'Responda sobre a Participação da família ou responsável.',
          confirmacao: 'Confirme que as informações são verdadeiras e autorize o compartilhamento.',
        },
      }),
    })
  })

  it('"Não" também é resposta: com a confirmação, a etapa conclui', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), {
      casoId,
      etapa: 'participacao',
      dados: { participacaoDaPessoa: 'NAO', participacaoDaFamilia: 'PARCIALMENTE', confirmacao: true },
    })

    expect(salvo).toMatchObject({ ok: true, dados: { pendencias: {} } })
  })
})

describe('valores inválidos nas etapas 2 a 6 são recusados, mesmo no rascunho', () => {
  it.each([
    ['texto com mais de 1.000 caracteres', { etapa: 'contextualizacao', dados: { pessoa: 'a'.repeat(1001) } }, { pessoa: 'Informações sobre a pessoa pode ter até 1.000 caracteres.' }],
    ['opcional com mais de 1.000 caracteres', { etapa: 'familiaETerritorio', dados: { fatoresDeProtecaoERisco: 'a'.repeat(1001) } }, { fatoresDeProtecaoERisco: 'Fatores de proteção e de risco no território pode ter até 1.000 caracteres.' }],
    ['"Outra" com mais de 200 caracteres', { etapa: 'avaliacao', dados: { necessidadesDeApoio: ['OUTRA'], outraNecessidade: 'a'.repeat(201) } }, { outraNecessidade: 'Outra necessidade de apoio pode ter até 200 caracteres.' }],
    ['Início do problema inexistente', { etapa: 'historia', dados: { inicioDoProblema: '2026-02-30' } }, { inicioDoProblema: 'Informe uma data válida em Início do problema.' }],
    ['Início do problema depois de hoje', { etapa: 'historia', dados: { inicioDoProblema: '2026-04-17' } }, { inicioDoProblema: 'Início do problema não pode ser depois de hoje.' }],
    ['necessidade de apoio fora da lista', { etapa: 'avaliacao', dados: { necessidadesDeApoio: ['FAZER_TUDO'] } }, { necessidadesDeApoio: 'Escolha entre as opções de Principais necessidades de apoio da equipe.' }],
    ['participação fora de Sim, Não ou Parcialmente', { etapa: 'participacao', dados: { participacaoDaPessoa: 'TALVEZ' } }, { participacaoDaPessoa: 'Escolha Sim, Não ou Parcialmente em Participação da pessoa (usuário[a]).' }],
  ])('%s', (_caso, entrada, campos) => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const casoId = novoRascunho(servico)
    const antes = servico.caso.abrirSolicitacao(sessao, casoId)

    const salvo = servico.caso.salvarEtapa(sessao, { casoId, ...entrada } as Parameters<typeof servico.caso.salvarEtapa>[1])

    expect(salvo).toEqual({ ok: false, erro: { codigo: 'CAMPOS_INVALIDOS', mensagem: 'Confira os campos destacados.', campos } })
    expect(servico.caso.abrirSolicitacao(sessao, casoId)).toEqual(antes)
  })

  it('texto com exatamente 1.000 caracteres é aceito', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, JULIANA), {
      casoId,
      etapa: 'contextualizacao',
      dados: { pessoa: 'a'.repeat(1000) },
    })

    expect(salvo.ok).toBe(true)
  })
})

describe('"Voltar" e "Avançar" não perdem o que foi digitado', () => {
  it('cada etapa grava só os seus campos; as outras etapas continuam como estavam', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const casoId = novoRascunho(servico)

    servico.caso.salvarEtapa(sessao, { casoId, etapa: 'contextualizacao', dados: { pessoa: 'Mulher de 32 anos.' } })
    servico.caso.salvarEtapa(sessao, { casoId, etapa: 'historia', dados: { evolucao: 'Piora.' } })
    servico.caso.salvarEtapa(sessao, { casoId, etapa: 'contextualizacao', dados: { familia: 'Mora com a mãe.' } })

    expect(servico.caso.abrirSolicitacao(sessao, casoId)).toMatchObject({
      ok: true,
      dados: {
        identificacao: { motivo: '' },
        contextualizacao: { pessoa: 'Mulher de 32 anos.', familia: 'Mora com a mãe.', ambiente: '' },
        historia: { evolucao: 'Piora.', inicioDoProblema: null },
      },
    })
  })

  it('salvar a etapa carimba a alteração com quem salvou', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)
    const renato = entrarComo(servico, 'renato.farias@exemplo.org') // mesma UBS, outra eSF

    servico.caso.salvarEtapa(renato, { casoId, etapa: 'historia', dados: { evolucao: 'Piora.' } })

    expect(servico.caso.abrirSolicitacao(renato, casoId)).toMatchObject({ dados: { alteradoPor: 'Renato Farias' } })
  })
})

describe('permissões das etapas 2 a 6', () => {
  it('Profissional da UBS de outra UBS não altera a etapa', () => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    const salvo = servico.caso.salvarEtapa(entrarComo(servico, 'luana.prado@exemplo.org'), {
      casoId,
      etapa: 'historia',
      dados: { evolucao: 'Piora.' },
    })

    expect(salvo).toEqual({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO', mensagem: 'Sem permissão: esta Solicitação é de outra UBS.' },
    })
  })

  it.each([
    ['Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não altera a etapa', (_perfil, email) => {
    const servico = criarServicoDeTeste()
    const casoId = novoRascunho(servico)

    expect(
      servico.caso.salvarEtapa(entrarComo(servico, email), { casoId, etapa: 'historia', dados: {} }),
    ).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })

  it('Caso inexistente: não encontrado', () => {
    const servico = criarServicoDeTeste()

    expect(
      servico.caso.salvarEtapa(entrarComo(servico, JULIANA), { casoId: 'caso-nao-existe', etapa: 'historia', dados: {} }),
    ).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } })
  })

  it('sessão encerrada não salva a etapa', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const casoId = novoRascunho(servico)
    servico.autenticacao.sair(sessao)

    expect(servico.caso.salvarEtapa(sessao, { casoId, etapa: 'historia', dados: {} })).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })
})

describe('resumo da Solicitação', () => {
  it('abrir a Solicitação traz as 6 etapas e, em cada uma, o que falta', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const casoId = novoRascunho(servico)
    servico.caso.salvarEtapa(sessao, { casoId, etapa: 'familiaETerritorio', dados: { configuracaoFamiliar: 'Mãe.', redeDeApoio: 'Igreja.' } })

    const aberta = servico.caso.abrirSolicitacao(sessao, casoId)

    expect(aberta).toMatchObject({
      ok: true,
      dados: {
        familiaETerritorio: { configuracaoFamiliar: 'Mãe.', redeDeApoio: 'Igreja.', condicoesDoTerritorio: '', fatoresDeProtecaoERisco: '' },
        avaliacao: { necessidadesDeApoio: [] },
        participacao: { participacaoDaPessoa: null, confirmacao: false },
        etapas: [
          { numero: 1, concluida: false },
          { numero: 2, concluida: false },
          { numero: 3, concluida: false },
          { numero: 4, concluida: false, pendencias: { condicoesDoTerritorio: 'Descreva as Condições do território e ambiente de vida.' } },
          { numero: 5, concluida: false },
          { numero: 6, concluida: false },
        ],
      },
    })
  })
})

describe('dados de demonstração das etapas 2 a 6', () => {
  it('o rascunho da Maria tem as etapas 1 a 5 completas e, na 6, só falta a confirmação', () => {
    const servico = criarServicoDeTeste()

    const aberta = servico.caso.abrirSolicitacao(entrarComo(servico, JULIANA), 'caso-rascunho-maria')

    expect(aberta).toMatchObject({
      ok: true,
      dados: {
        etapas: [
          { concluida: true },
          { concluida: true },
          { concluida: true },
          { concluida: true },
          { concluida: true },
          {
            concluida: false,
            pendencias: { confirmacao: 'Confirme que as informações são verdadeiras e autorize o compartilhamento.' },
          },
        ],
      },
    })
  })

  it('as etapas 2 a 6 dos rascunhos de demonstração respeitam as regras: salvar de novo é aceito', () => {
    const servico = criarServicoDeTeste()
    const rascunhos: [string, string][] = [
      ['caso-rascunho-maria', JULIANA],
      ['caso-rascunho-antonio', JULIANA],
      ['caso-rascunho-francisca', 'luana.prado@exemplo.org'],
    ]
    const etapas = ['contextualizacao', 'historia', 'familiaETerritorio', 'avaliacao', 'participacao'] as const

    for (const [casoId, email] of rascunhos) {
      const sessao = entrarComo(servico, email)
      for (const etapa of etapas) {
        expect(servico.caso.salvarEtapa(sessao, { casoId, etapa, dados: {} }).ok, `${casoId} ${etapa}`).toBe(true)
      }
    }
  })
})
