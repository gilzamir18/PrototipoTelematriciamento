import { describe, expect, it } from 'vitest'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import { CODIGOS_DO_CASO } from '@/servico/caso/maquina-de-estados'
import type { Caso } from '@/servico/caso/repositorio'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'
import type { NovoMatriciamento } from '@/servico/registro/repositorio'

const JULIANA = 'juliana.souza@exemplo.org' // Profissional da UBS Santa Esperança (eSF Ipê)
const RENATO = 'renato.farias@exemplo.org' // Profissional da UBS Santa Esperança (eSF Jacarandá)
const LUANA = 'luana.prado@exemplo.org' // Profissional da UBS Centro (outra UBS)
const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora do CAPS Geral Norte
const HELENA = 'helena.vasconcelos@exemplo.org' // Profissional de Referência do CAPS AD Norte
const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS
const MARTA = 'marta.ribeiro@exemplo.org' // Administradora do sistema

const CLAUDIA = 'caso-discutido-claudia' // EM_ACOMPANHAMENTO, novoMatriciamento: 'A_DEFINIR'
const DERIVADO_DEMO = 'caso-derivado-claudia' // EM_ANALISE, derivado de CLAUDIA, MAT-2026-0132

type Servico = ReturnType<typeof criarServicoDeTeste>

/** Inicia uma Reunião de hoje, abre a discussão do Caso, preenche o Registro e encerra o Caso. */
function encerrarCasoNaReuniao(
  servico: Servico,
  reuniaoId: string,
  casoId: string,
  novoMatriciamento: NovoMatriciamento,
) {
  const carlos = entrarComo(servico, CARLOS)
  const iniciada = servico.reuniao.iniciar(carlos, reuniaoId)
  if (!iniciada.ok) throw new Error(iniciada.erro.mensagem)
  const aberta = servico.reuniao.abrirDiscussao(carlos, { reuniaoId, casoId })
  if (!aberta.ok) throw new Error(aberta.erro.mensagem)
  const salvo = servico.registro.salvarRascunho(carlos, {
    casoId,
    secoes: {
      discussao: { sintese: 'Discussão concluída.', consensos: 'Acompanhamento compartilhado na APS.' },
      encaminhamentos: {
        itens: [{ responsavel: 'APS', acao: 'Consultas quinzenais na UBS.', prazo: '2026-04-20' }],
        compartilhadoComUsuario: 'SIM',
        validacao: { usuario: true, familia: false, outro: null },
      },
      participacao: {
        participou: 'SIM',
        formas: ['SINCRONA'],
        contribuicoes: 'Concordou com o acompanhamento.',
        pactuacao: 'SIM',
        observacoes: '',
      },
      encerramento: { construirPts: 'NAO', novoMatriciamento },
    },
  })
  if (!salvo.ok) throw new Error(salvo.erro.mensagem)
  const encerrado = servico.reuniao.encerrarCaso(carlos, { reuniaoId, casoId })
  if (!encerrado.ok) throw new Error(encerrado.erro.mensagem)
}

describe('criar Caso derivado a partir de um Caso elegível (ADR 0008; US 134)', () => {
  it('cria um Caso em RASCUNHO com a Solicitação copiada, data de hoje, confirmação desmarcada, sem Anexos e sem mudar o Caso de origem', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)

    // Encerra caso-sala-beatriz (que tem Anexo genograma-bns.pdf) com novoMatriciamento = 'SIM'
    encerrarCasoNaReuniao(servico, 'reuniao-remota-beatriz', 'caso-sala-beatriz', 'SIM')
    const anexosDaOrigem = servico.anexo.anexosDoCaso(juliana, 'caso-sala-beatriz')
    expect(anexosDaOrigem.ok && anexosDaOrigem.dados.length).toBeGreaterThan(0)

    const origemAntes = servico.caso.abrirCasoDaUbs(juliana, 'caso-sala-beatriz')
    const solicitacaoAntes = servico.caso.abrirSolicitacao(juliana, 'caso-sala-beatriz')
    if (!origemAntes.ok || !solicitacaoAntes.ok) throw new Error('Origem indisponível')

    const criado = servico.caso.criarCasoDerivado(juliana, 'caso-sala-beatriz')

    expect(criado.ok).toBe(true)
    if (!criado.ok) return
    const derivado = criado.dados

    expect(derivado.casoId).not.toBe('caso-sala-beatriz')
    expect(derivado.estado).toBe('RASCUNHO')
    expect(derivado.protocolo).toBeNull()
    expect(derivado.casoDeOrigem).toMatchObject({
      casoId: 'caso-sala-beatriz',
      protocolo: origemAntes.dados.protocolo,
      estado: 'EM_ACOMPANHAMENTO',
    })

    // Etapas 1 a 6 copiadas por valor, com data de hoje e confirmação desmarcada
    expect(derivado.identificacao).toEqual({
      ...solicitacaoAntes.dados.identificacao,
      dataDaSolicitacao: '2026-04-16',
    })
    expect(derivado.contextualizacao).toEqual(solicitacaoAntes.dados.contextualizacao)
    expect(derivado.historia).toEqual(solicitacaoAntes.dados.historia)
    expect(derivado.familiaETerritorio).toEqual(solicitacaoAntes.dados.familiaETerritorio)
    expect(derivado.avaliacao).toEqual(solicitacaoAntes.dados.avaliacao)
    expect(derivado.participacao).toEqual({
      ...solicitacaoAntes.dados.participacao,
      confirmacao: false,
    })

    // Etapas 1 a 5 já concluídas; etapa 6 pendente apenas pela confirmação
    expect(derivado.etapas.slice(0, 5).every((e) => e.concluida)).toBe(true)
    expect(derivado.etapas[5].concluida).toBe(false)
    expect(Object.keys(derivado.etapas[5].pendencias)).toEqual(['confirmacao'])

    // Sem os Anexos da origem (mesmo quando a origem tem Anexos)
    expect(servico.anexo.anexosDoCaso(juliana, derivado.casoId)).toEqual({ ok: true, dados: [] })

    // Editar o Caso derivado não muda o Caso de origem
    const editado = servico.caso.salvarIdentificacao(juliana, {
      casoId: derivado.casoId,
      identificacao: { motivo: 'Motivo atualizado para novo matriciamento.' },
    })
    expect(editado.ok).toBe(true)
    expect(servico.caso.abrirCasoDaUbs(juliana, 'caso-sala-beatriz')).toEqual(origemAntes)
    expect(servico.caso.abrirSolicitacao(juliana, 'caso-sala-beatriz')).toEqual(solicitacaoAntes)
  })

  it('também permite derivar quando o encerramento indicou "A definir" e por qualquer eSF da UBS do Caso', () => {
    const servico = criarServicoDeTeste()
    const renato = entrarComo(servico, RENATO) // eSF Jacarandá; CLAUDIA é da eSF Ipê na mesma UBS

    const criado = servico.caso.criarCasoDerivado(renato, CLAUDIA)

    expect(criado).toMatchObject({
      ok: true,
      dados: {
        estado: 'RASCUNHO',
        casoDeOrigem: { casoId: CLAUDIA, protocolo: 'MAT-2026-0137' },
      },
    })
  })

  it('também permite derivar quando o Caso está CONCLUIDO (não devolvido) e o Registro indicou novo matriciamento', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico = criarServicoDeTeste({ armazenamento })
    // Simula a conclusão do Caso após a Reunião (operação implementada no ticket #23 em paralelo)
    const lista = armazenamento.ler<Caso[]>('colecao:casos') ?? []
    armazenamento.gravar(
      'colecao:casos',
      lista.map((c) => (c.id === CLAUDIA ? { ...c, estado: 'CONCLUIDO', motivoDaConclusao: 'CONCLUIDO' } : c)),
    )

    const juliana = entrarComo(servico, JULIANA)
    expect(servico.caso.vinculosDoCaso(juliana, CLAUDIA)).toMatchObject({
      ok: true,
      dados: { novaSolicitacao: { disponivel: true } },
    })
    expect(servico.caso.criarCasoDerivado(juliana, CLAUDIA)).toMatchObject({
      ok: true,
      dados: { estado: 'RASCUNHO', casoDeOrigem: { casoId: CLAUDIA, estado: 'CONCLUIDO' } },
    })
  })

  it('limpa o Serviço matriciador (equipeId) quando a Equipe/CAPS da origem não está mais ativa na Região', () => {
    const servico = criarServicoDeTeste()
    const marta = entrarComo(servico, MARTA)
    const juliana = entrarComo(servico, JULIANA)

    expect(servico.organizacao.inativarUnidadeDeSaude(marta, 'caps-geral-norte').ok).toBe(true)

    const criado = servico.caso.criarCasoDerivado(juliana, CLAUDIA)
    expect(criado.ok).toBe(true)
    if (!criado.ok) return
    expect(criado.dados.identificacao.equipeId).toBeNull()
    expect(criado.dados.etapas[0].pendencias).toHaveProperty('equipeId')

    // O rascunho criado continua válido para edição na etapa 1
    expect(
      servico.caso.salvarIdentificacao(juliana, {
        casoId: criado.dados.casoId,
        identificacao: { motivo: 'Reavaliando com outro serviço.' },
      }).ok,
    ).toBe(true)
  })
})

describe('condições em que a derivação é recusada', () => {
  it('recusa quando o encerramento indicou novo matriciamento "Não"', () => {
    const servico = criarServicoDeTeste()
    encerrarCasoNaReuniao(servico, 'reuniao-presencial-mateus', 'caso-reuniao-mateus', 'NAO')
    const juliana = entrarComo(servico, JULIANA)

    expect(servico.caso.vinculosDoCaso(juliana, 'caso-reuniao-mateus')).toMatchObject({
      ok: true,
      dados: { novaSolicitacao: { disponivel: false } },
    })
    expect(servico.caso.criarCasoDerivado(juliana, 'caso-reuniao-mateus')).toMatchObject({
      ok: false,
      erro: { codigo: CODIGOS_DO_CASO.DERIVACAO_NAO_PERMITIDA },
    })
  })

  it.each([
    ['em RASCUNHO', 'caso-rascunho-maria'],
    ['ENVIADO', 'caso-enviado-raimunda'],
    ['EM_ANALISE', 'caso-em-analise-maria'],
    ['AGUARDANDO_INFORMACOES', 'caso-aguardando-francisca'],
    ['REUNIAO_AGENDADA', 'caso-reuniao-antonio'],
    ['CONCLUIDO por Devolução (sem Reunião/Registro)', 'caso-devolvido-maria'],
    ['EM_ACOMPANHAMENTO sem Registro do encontro', 'caso-acompanhamento-joao'],
    ['CONCLUIDO sem Registro do encontro', 'caso-concluido-raimunda'],
  ])('recusa Caso %s com DERIVACAO_NAO_PERMITIDA', (_rotulo, casoId) => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)

    expect(servico.caso.vinculosDoCaso(juliana, casoId)).toMatchObject({
      ok: true,
      dados: { novaSolicitacao: { disponivel: false } },
    })
    expect(servico.caso.criarCasoDerivado(juliana, casoId)).toMatchObject({
      ok: false,
      erro: { codigo: CODIGOS_DO_CASO.DERIVACAO_NAO_PERMITIDA },
    })
  })

  it.each([
    ['Profissional de Referência', CARLOS],
    ['Matriciadora', ANA],
    ['Coordenador da RAPS', PAULO],
    ['Administradora do sistema', MARTA],
    ['Profissional da UBS de outra UBS', LUANA],
  ])('recusa %s com SEM_PERMISSAO', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.caso.criarCasoDerivado(entrarComo(servico, email), CLAUDIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('recusa sessão encerrada / Conta inativa com SESSAO_INVALIDA e Caso inexistente com NAO_ENCONTRADO', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)

    expect(servico.caso.criarCasoDerivado(juliana, 'caso-que-nao-existe')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })

    servico.autenticacao.sair(juliana)
    expect(servico.caso.criarCasoDerivado(juliana, CLAUDIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
    const renato = entrarComo(servico, RENATO)
    expect(servico.contas.inativar(entrarComo(servico, MARTA), 'conta-renato-farias', { motivo: 'Licença.' }).ok).toBe(true)
    expect(servico.caso.criarCasoDerivado(renato, CLAUDIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })
})

describe('vínculos entre Caso de origem e Casos derivados (US 135)', () => {
  it('dados de demonstração já ligam caso-discutido-claudia ↔ caso-derivado-claudia para UBS, Equipe e Coordenador', () => {
    const servico = criarServicoDeTeste()

    for (const email of [JULIANA, CARLOS, ANA, PAULO]) {
      const sessao = entrarComo(servico, email)

      const naOrigem = servico.caso.vinculosDoCaso(sessao, CLAUDIA)
      expect(naOrigem).toMatchObject({
        ok: true,
        dados: {
          casoDeOrigem: null,
          casosDerivados: [expect.objectContaining({ casoId: DERIVADO_DEMO, protocolo: 'MAT-2026-0132' })],
          novaSolicitacao: { disponivel: email === JULIANA },
        },
      })

      const noDerivado = servico.caso.vinculosDoCaso(sessao, DERIVADO_DEMO)
      expect(noDerivado).toMatchObject({
        ok: true,
        dados: {
          casoDeOrigem: expect.objectContaining({ casoId: CLAUDIA, protocolo: 'MAT-2026-0137' }),
          casosDerivados: [],
          novaSolicitacao: { disponivel: false },
        },
      })
    }
  })

  it('respeita casoVisivel: Equipe não vê derivado em RASCUNHO nem enviado a outra Equipe; UBS e Coordenador veem tudo', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)
    const carlos = entrarComo(servico, CARLOS)
    const helena = entrarComo(servico, HELENA)
    const paulo = entrarComo(servico, PAULO)

    // 1. UBS cria novo derivado em RASCUNHO (ainda não enviado)
    const rascunho = servico.caso.criarCasoDerivado(juliana, CLAUDIA)
    if (!rascunho.ok) throw new Error(rascunho.erro.mensagem)
    const novoId = rascunho.dados.casoId

    // UBS vê o derivado em RASCUNHO; Coordenador também vê; Equipe do CAPS Geral Norte NÃO vê o rascunho
    const naUbs = servico.caso.vinculosDoCaso(juliana, CLAUDIA)
    const noCoordenador = servico.caso.vinculosDoCaso(paulo, CLAUDIA)
    const naEquipeAntes = servico.caso.vinculosDoCaso(carlos, CLAUDIA)
    expect(naUbs.ok && naUbs.dados.casosDerivados.map((c) => c.casoId)).toContain(novoId)
    expect(noCoordenador.ok && noCoordenador.dados.casosDerivados.map((c) => c.casoId)).toContain(novoId)
    expect(naEquipeAntes.ok && naEquipeAntes.dados.casosDerivados.map((c) => c.casoId)).not.toContain(novoId)

    // 2. UBS marca a confirmação e envia o novo derivado para OUTRA Equipe (CAPS AD Norte)
    expect(
      servico.caso.salvarEtapa(juliana, { casoId: novoId, etapa: 'participacao', dados: { confirmacao: true } }).ok,
    ).toBe(true)
    expect(servico.caso.enviarSolicitacao(juliana, { casoId: novoId, equipeId: 'equipe-caps-ad-norte' }).ok).toBe(true)

    // CAPS Geral Norte continua não vendo o derivado enviado ao CAPS AD Norte
    const naEquipeDepois = servico.caso.vinculosDoCaso(carlos, CLAUDIA)
    expect(naEquipeDepois.ok && naEquipeDepois.dados.casosDerivados.map((c) => c.casoId)).not.toContain(novoId)

    // CAPS AD Norte vê o derivado, mas NÃO vê o Caso de origem (que é do CAPS Geral Norte)
    const noCapsAd = servico.caso.vinculosDoCaso(helena, novoId)
    expect(noCapsAd).toMatchObject({
      ok: true,
      dados: { casoDeOrigem: null, casosDerivados: [] },
    })

    // UBS e Coordenador veem o link do derivado de volta à origem
    expect(servico.caso.vinculosDoCaso(juliana, novoId)).toMatchObject({
      ok: true,
      dados: { casoDeOrigem: { casoId: CLAUDIA } },
    })
    expect(servico.caso.vinculosDoCaso(paulo, novoId)).toMatchObject({
      ok: true,
      dados: { casoDeOrigem: { casoId: CLAUDIA } },
    })
  })

  it('recusa Administrador, outra UBS, outra Equipe, Caso inexistente e sessão inválida em vinculosDoCaso', () => {
    const servico = criarServicoDeTeste()

    expect(servico.caso.vinculosDoCaso(entrarComo(servico, MARTA), CLAUDIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.caso.vinculosDoCaso(entrarComo(servico, LUANA), CLAUDIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.caso.vinculosDoCaso(entrarComo(servico, HELENA), CLAUDIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.caso.vinculosDoCaso(entrarComo(servico, JULIANA), 'caso-inexistente')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
    const sessao = entrarComo(servico, JULIANA)
    servico.autenticacao.sair(sessao)
    expect(servico.caso.vinculosDoCaso(sessao, CLAUDIA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })
})
