/**
 * Análise (spec #1, "Equipe: Gestão do matriciamento e Análise"; US 72–82): o que a Equipe de
 * matriciamento faz com os Casos enviados a ela. A mudança de estado passa por `aplicar`.
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { aplicar } from '../caso/aplicar'
import { casoParaLeitura, type CasoParaLeitura } from '../caso/leitura'
import { perfisDaAcao, transicionar, type EstadoDoCaso } from '../caso/maquina-de-estados'
import { perguntar } from '../caso/pedido-de-informacoes'
import { casos, type Caso, type ClassificacaoDaEquipe } from '../caso/repositorio'
import { casoVisivel } from '../caso/visibilidade'
import { contas, type Conta } from '../contas/repositorio'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { unidades } from '../organizacao/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { notificarDevolucao, notificarPedidoDeInformacoes } from '../notificacoes/emitir'
import { concluirCaso } from './conclusao'

export type { ClassificacaoDaEquipe } from '../caso/repositorio'

/** As abas da "Gestão do matriciamento" (pág. 18; US 72), na ordem da tela. */
export type AbaDaGestao = 'RECEBIDAS' | 'EM_ANALISE' | 'EM_AGENDAMENTO' | 'EM_ACOMPANHAMENTO' | 'CONCLUIDAS'

const ABAS: readonly { aba: AbaDaGestao; rotulo: string; estados: readonly EstadoDoCaso[] }[] = [
  { aba: 'RECEBIDAS', rotulo: 'Solicitações recebidas', estados: ['ENVIADO'] },
  { aba: 'EM_ANALISE', rotulo: 'Em análise', estados: ['EM_ANALISE', 'AGUARDANDO_INFORMACOES'] },
  { aba: 'EM_AGENDAMENTO', rotulo: 'Em agendamento', estados: ['REUNIAO_AGENDADA'] },
  { aba: 'EM_ACOMPANHAMENTO', rotulo: 'Em acompanhamento', estados: ['EM_ACOMPANHAMENTO'] },
  { aba: 'CONCLUIDAS', rotulo: 'Concluídas', estados: ['CONCLUIDO'] },
]

const abaDoEstado = (estado: EstadoDoCaso): AbaDaGestao =>
  ABAS.find((aba) => aba.estados.includes(estado))?.aba ?? 'RECEBIDAS'

/**
 * A classificação que a lista mostra (US 78): a da Equipe quando existir; senão, a Classificação
 * de risco da UBS. `grau` serve à cor e ao filtro; `rotulo` diz o nome e de quem é.
 */
export interface ClassificacaoMostrada {
  origem: 'EQUIPE' | 'UBS'
  grau: ClassificacaoDaEquipe
  rotulo: string
}

/** Uma linha da lista de uma aba (US 73). */
export interface CasoNaGestao {
  casoId: string
  protocolo: string | null
  /** UBS de origem. */
  ubs: string
  /** Iniciais e idade: "R.C.B. (55 anos)". */
  usuarioSus: string
  enviadoEm: string
  estado: EstadoDoCaso
  rotuloDoEstado: string
  classificacao: ClassificacaoMostrada | null
}

export interface FiltroDaGestao {
  /** Padrão: "Solicitações recebidas". */
  aba?: AbaDaGestao
  /** Parte do nome da UBS, das iniciais do Usuário ou do protocolo; sem diferença de acento ou caixa. */
  busca?: string
  classificacao?: ClassificacaoDaEquipe
}

export interface GestaoDoMatriciamento {
  caps: { id: string; nome: string }
  equipe: { id: string; nome: string }
  /** Contadores de todas as abas, sem o filtro. */
  abas: { aba: AbaDaGestao; rotulo: string; total: number }[]
  /** Casos da aba pedida, com o filtro, do Envio mais recente ao mais antigo. */
  casos: CasoNaGestao[]
}

/** Ações da Equipe sobre o Caso: Análise (classificar, pedir informações, agendar, devolver) e Acompanhamento (concluir). */
export type AcaoDaAnalise = 'CLASSIFICAR' | 'SOLICITAR_INFORMACOES' | 'AGENDAR' | 'DEVOLVER' | 'CONCLUIR'

/** Se a Conta pode fazer a ação agora; se não, por quê, em linguagem simples (US 81). */
export type Disponibilidade = { disponivel: true } | { disponivel: false; motivo: string }

/**
 * O Caso como a Equipe o abre (pág. 18; US 75): o mesmo Caso para leitura da UBS (`casoParaLeitura`),
 * com o estado como a Equipe o vê e o que é da Análise. O Usuário do SUS aparece só por iniciais e
 * idade (US 39): o identificador dele não vem na Solicitação. `proximaAcao` é a da UBS e fica nula.
 */
export interface CasoDaEquipe extends CasoParaLeitura {
  /** A aba da Gestão em que o Caso está agora. */
  aba: AbaDaGestao
  /** Quem da Equipe abriu o Caso pela primeira vez, e quando (US 76). */
  abertoPelaEquipe: { por: string; em: string } | null
  /** A `classificacaoDeRisco` é a da UBS, na Solicitação; a Equipe nunca a altera (US 77). */
  classificacaoDaEquipe: ClassificacaoDaEquipe | null
  acoes: Record<AcaoDaAnalise, Disponibilidade>
}

type ContaDaEquipe = Extract<Conta, { perfil: 'PROFISSIONAL_REFERENCIA' | 'MATRICIADOR' }>

const PERFIS_DA_EQUIPE = perfisDaAcao('ABRIR_PELA_EQUIPE')

/** O estado como a Equipe o vê. */
const ROTULO_PARA_A_EQUIPE: Record<EstadoDoCaso, string> = {
  RASCUNHO: 'Rascunho',
  ENVIADO: 'Recebida',
  EM_ANALISE: 'Em análise',
  AGUARDANDO_INFORMACOES: 'Aguardando a UBS',
  REUNIAO_AGENDADA: 'Reunião agendada',
  EM_ACOMPANHAMENTO: 'Em acompanhamento',
  CONCLUIDO: 'Concluída',
}

function rotuloParaAEquipe(caso: Caso): string {
  return caso.estado === 'CONCLUIDO' && caso.motivoDaConclusao === 'DEVOLVIDO' ? 'Devolvida' : ROTULO_PARA_A_EQUIPE[caso.estado]
}

export const ROTULO_DA_CLASSIFICACAO_DA_EQUIPE: Record<ClassificacaoDaEquipe, string> = {
  BAIXA: 'Baixa',
  MEDIA: 'Média',
  ALTA: 'Alta',
}

const GRAU_DO_RISCO = { BAIXO: 'BAIXA', MEDIO: 'MEDIA', ALTO: 'ALTA' } as const
const ROTULO_DO_RISCO = { BAIXO: 'Risco baixo', MEDIO: 'Risco médio', ALTO: 'Risco alto' } as const

function classificacaoMostrada(caso: Caso): ClassificacaoMostrada | null {
  if (caso.classificacaoDaEquipe) {
    const grau = caso.classificacaoDaEquipe
    return { origem: 'EQUIPE', grau, rotulo: `${ROTULO_DA_CLASSIFICACAO_DA_EQUIPE[grau]} (Equipe)` }
  }
  const risco = caso.solicitacao.identificacao.classificacaoDeRisco
  return risco ? { origem: 'UBS', grau: GRAU_DO_RISCO[risco], rotulo: `${ROTULO_DO_RISCO[risco]} (UBS)` } : null
}

const nomeDaConta = (ctx: Contexto, id: string) => contas.obter(ctx, id)?.nome ?? 'Conta removida'

/** "Santa Esperança" e "santa esperanca" se encontram. */
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

/** A Equipe de matriciamento da Conta: a ativa do CAPS do Profissional de Referência, ou a do Matriciador. */
function equipeDaConta(ctx: Contexto, conta: ContaDaEquipe) {
  if (conta.perfil === 'MATRICIADOR') return equipesDeMatriciamento.obter(ctx, conta.equipeId)
  return equipesDeMatriciamento.listar(ctx).find((equipe) => equipe.capsId === conta.capsId && equipe.ativa)
}

/** US 74: só os Casos enviados à Equipe (o rascunho que a escolheu ainda não chegou a ela). */
const enviadoA = (caso: Caso, equipeId: string | undefined) =>
  caso.estado !== 'RASCUNHO' && !!equipeId && caso.solicitacao.identificacao.equipeId === equipeId

const iniciaisEIdade = (usuario: CasoParaLeitura['usuarioSus']) =>
  usuario ? `${usuario.iniciais} (${usuario.idade} ${usuario.idade === 1 ? 'ano' : 'anos'})` : '—'

function naGestao(ctx: Contexto, caso: Caso): CasoNaGestao {
  const leitura = casoParaLeitura(ctx, caso)
  return {
    casoId: caso.id,
    protocolo: caso.protocolo,
    ubs: leitura.ubs.nome,
    usuarioSus: iniciaisEIdade(leitura.usuarioSus),
    enviadoEm: leitura.enviadoEm ?? caso.criadoEm,
    estado: caso.estado,
    rotuloDoEstado: rotuloParaAEquipe(caso),
    classificacao: classificacaoMostrada(caso),
  }
}

function passaNoFiltro(item: CasoNaGestao, filtro: FiltroDaGestao): boolean {
  if (filtro.classificacao && item.classificacao?.grau !== filtro.classificacao) return false
  const busca = normalizar(filtro.busca ?? '')
  if (!busca) return true
  return [item.ubs, item.usuarioSus, item.protocolo ?? ''].some((texto) => normalizar(texto).includes(busca))
}

/** Quem faz cada ação, quando o Perfil da Conta não pode (a tabela `TRANSICOES` diz os Perfis). */
const SO_O_PROFISSIONAL_DE_REFERENCIA: Record<AcaoDaAnalise, string> = {
  CLASSIFICAR: 'Classificar cabe à Equipe de matriciamento.',
  SOLICITAR_INFORMACOES: 'Solicitar informações cabe à Equipe de matriciamento.',
  AGENDAR: 'Agendar a Reunião de matriciamento cabe ao Profissional de Referência.',
  DEVOLVER: 'Devolver à UBS cabe ao Profissional de Referência.',
  CONCLUIR: 'Só o Profissional de Referência da Equipe pode concluir o Caso.',
}

/** Limite das orientações da Devolução: o mesmo dos textos da Solicitação (1.000 caracteres). */
export const LIMITE_DAS_ORIENTACOES = 1000

const ACOES_DA_ANALISE: readonly AcaoDaAnalise[] = ['CLASSIFICAR', 'SOLICITAR_INFORMACOES', 'AGENDAR', 'DEVOLVER', 'CONCLUIR']

/** Pela máquina de estados: a ação vale no estado do Caso e para o Perfil da Conta? */
function disponibilidade(caso: Caso, conta: ContaDaEquipe, acao: AcaoDaAnalise): Disponibilidade {
  const transicao = transicionar(caso.estado, acao)
  if (!transicao.ok) {
    if (acao === 'CONCLUIR') {
      if (caso.estado === 'CONCLUIDO') {
        return { disponivel: false, motivo: 'Este Caso já foi concluído e agora é só para leitura.' }
      }
      return { disponivel: false, motivo: 'Disponível só com o Caso em acompanhamento.' }
    }
    if (caso.estado === 'AGUARDANDO_INFORMACOES') {
      return { disponivel: false, motivo: 'O Caso aguarda a resposta da UBS ao pedido de informações.' }
    }
    return { disponivel: false, motivo: 'Disponível só com o Caso em análise.' }
  }
  if (!transicao.dados.perfis.includes(conta.perfil)) return { disponivel: false, motivo: SO_O_PROFISSIONAL_DE_REFERENCIA[acao] }
  return { disponivel: true }
}

function vistaDaEquipe(ctx: Contexto, caso: Caso, conta: ContaDaEquipe): CasoDaEquipe {
  const leitura = casoParaLeitura(ctx, caso)
  const { solicitacao } = leitura
  const abertura = caso.historico.find((evento) => evento.acao === 'ABRIR_PELA_EQUIPE')
  return {
    ...leitura,
    rotuloDoEstado: rotuloParaAEquipe(caso),
    proximaAcao: null,
    solicitacao: { ...solicitacao, identificacao: { ...solicitacao.identificacao, usuarioSusId: null } },
    aba: abaDoEstado(caso.estado),
    abertoPelaEquipe: abertura ? { por: nomeDaConta(ctx, abertura.contaId), em: abertura.em } : null,
    classificacaoDaEquipe: caso.classificacaoDaEquipe ?? null,
    acoes: Object.fromEntries(ACOES_DA_ANALISE.map((acao) => [acao, disponibilidade(caso, conta, acao)])) as Record<
      AcaoDaAnalise,
      Disponibilidade
    >,
  }
}

function criar(ctx: Contexto) {
  return {
    /**
     * US 72–74, 78: "Gestão do matriciamento – <CAPS>": os contadores das cinco abas e a lista da aba
     * pedida, só com os Casos enviados à Equipe da Conta, filtrada por texto ou classificação.
     */
    gestaoDoMatriciamento(sessao: Sessao, filtro: FiltroDaGestao = {}): Resultado<GestaoDoMatriciamento> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_DA_EQUIPE)
      if (!autorizacao.ok) return autorizacao
      const equipe = equipeDaConta(ctx, autorizacao.dados as ContaDaEquipe)
      if (!equipe) {
        return falha(CODIGOS.NAO_ENCONTRADO, 'Este CAPS ainda não tem Equipe de matriciamento, e nenhum Caso chega a ele.')
      }
      const caps = unidades.obter(ctx, equipe.capsId)
      const daEquipe = casos.listar(ctx).filter((caso) => enviadoA(caso, equipe.id))
      const daAba = (aba: AbaDaGestao) => {
        const estados = ABAS.find((a) => a.aba === aba)?.estados ?? []
        return daEquipe.filter((caso) => estados.includes(caso.estado))
      }
      return sucesso({
        caps: { id: equipe.capsId, nome: caps?.nome ?? '' },
        equipe: { id: equipe.id, nome: equipe.nome },
        abas: ABAS.map(({ aba, rotulo }) => ({ aba, rotulo, total: daAba(aba).length })),
        casos: daAba(filtro.aba ?? 'RECEBIDAS')
          .map((caso) => naGestao(ctx, caso))
          .filter((item) => passaNoFiltro(item, filtro))
          .sort((a, b) => b.enviadoEm.localeCompare(a.enviadoEm)),
      })
    },

    /**
     * US 75, 76: abre um Caso enviado à Equipe da Conta. Na primeira abertura, o Caso ENVIADO passa
     * a EM_ANALISE, e o histórico guarda quem abriu e quando; nas seguintes, nada muda.
     * `passouParaAnalise` diz se esta abertura fez a transição, para a tela anunciar.
     */
    abrirCaso(sessao: Sessao, casoId: string): Resultado<CasoDaEquipe & { passouParaAnalise: boolean }> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_DA_EQUIPE)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados as ContaDaEquipe
      const acesso = casoVisivel(ctx, conta, casoId)
      if (!acesso.ok) return acesso
      let caso = acesso.dados
      const passouParaAnalise = caso.estado === 'ENVIADO'
      if (passouParaAnalise) {
        const aberto = aplicar(ctx, caso, 'ABRIR_PELA_EQUIPE', conta.id)
        if (!aberto.ok) return aberto
        caso = aberto.dados
        casos.gravar(ctx, caso)
      }
      return sucesso({ ...vistaDaEquipe(ctx, caso, conta), passouParaAnalise })
    },

    /**
     * US 77: a Equipe (Profissional de Referência ou Matriciador) registra a Classificação da Equipe
     * do Caso em análise, e pode revê-la. A Classificação de risco da UBS fica como está.
     */
    classificar(
      sessao: Sessao,
      entrada: { casoId: string; classificacao: ClassificacaoDaEquipe },
    ): Resultado<CasoDaEquipe> {
      const autorizacao = autorizar(ctx, sessao, perfisDaAcao('CLASSIFICAR'))
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados as ContaDaEquipe
      const acesso = casoVisivel(ctx, conta, entrada.casoId)
      if (!acesso.ok) return acesso
      const classificado = aplicar(ctx, acesso.dados, 'CLASSIFICAR', conta.id)
      if (!classificado.ok) return classificado
      if (!Object.hasOwn(ROTULO_DA_CLASSIFICACAO_DA_EQUIPE, entrada.classificacao)) {
        return falha(CODIGOS.CAMPOS_INVALIDOS, 'Escolha a classificação: Baixa, Média ou Alta.', {
          classificacao: 'Escolha Baixa, Média ou Alta.',
        })
      }
      const caso = { ...classificado.dados, classificacaoDaEquipe: entrada.classificacao }
      casos.gravar(ctx, caso)
      return sucesso(vistaDaEquipe(ctx, caso, conta))
    },

    /**
     * US 79: "Solicitar informações adicionais". A Equipe (Profissional de Referência ou Matriciador)
     * faz uma pergunta obrigatória à UBS, e o Caso em análise passa a AGUARDANDO_INFORMACOES até a
     * UBS responder (`servico.caso.responderInformacoes`).
     */
    solicitarInformacoes(sessao: Sessao, entrada: { casoId: string; pergunta: string }): Resultado<CasoDaEquipe> {
      const autorizacao = autorizar(ctx, sessao, perfisDaAcao('SOLICITAR_INFORMACOES'))
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados as ContaDaEquipe
      const acesso = casoVisivel(ctx, conta, entrada.casoId)
      if (!acesso.ok) return acesso
      const aplicado = aplicar(ctx, acesso.dados, 'SOLICITAR_INFORMACOES', conta.id)
      if (!aplicado.ok) return aplicado
      const caso = perguntar(ctx, aplicado.dados, entrada.pergunta, conta.id)
      if (!caso.ok) return caso
      casos.gravar(ctx, caso.dados)
      notificarPedidoDeInformacoes(ctx, caso.dados)
      return sucesso(vistaDaEquipe(ctx, caso.dados, conta))
    },

    /**
     * US 80: o Profissional de Referência faz a Devolução: conclui sem Reunião o Caso em análise que a
     * UBS pode conduzir sozinha, com orientações escritas, que a UBS lê no Caso (US 68).
     */
    devolver(sessao: Sessao, entrada: { casoId: string; orientacoes: string }): Resultado<CasoDaEquipe> {
      const autorizacao = autorizar(ctx, sessao, perfisDaAcao('DEVOLVER'))
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados as ContaDaEquipe
      const acesso = casoVisivel(ctx, conta, entrada.casoId)
      if (!acesso.ok) return acesso
      const devolvido = aplicar(ctx, acesso.dados, 'DEVOLVER', conta.id)
      if (!devolvido.ok) return devolvido
      const orientacoes = entrada.orientacoes.trim()
      if (!orientacoes) {
        return falha(CODIGOS.CAMPOS_INVALIDOS, 'Escreva as orientações à UBS para devolver o Caso.', {
          orientacoes: 'Escreva as orientações à UBS.',
        })
      }
      if (orientacoes.length > LIMITE_DAS_ORIENTACOES) {
        const mensagem = `As orientações podem ter até ${LIMITE_DAS_ORIENTACOES.toLocaleString('pt-BR')} caracteres.`
        return falha(CODIGOS.CAMPOS_INVALIDOS, mensagem, { orientacoes: mensagem })
      }
      const caso = {
        ...devolvido.dados,
        devolucao: { orientacoes, contaId: conta.id, em: agora(ctx) },
      }
      casos.gravar(ctx, caso)
      notificarDevolucao(ctx, caso)
      return sucesso(vistaDaEquipe(ctx, caso, conta))
    },

    /**
     * US 136: o Profissional de Referência conclui um Caso em Acompanhamento (EM_ACOMPANHAMENTO →
     * CONCLUIDO, motivo CONCLUIDO). Depois de concluído, o Caso e o PTS ficam só para leitura (RF24).
     */
    concluir(sessao: Sessao, casoId: string): Resultado<CasoDaEquipe> {
      return concluirCaso(ctx, sessao, casoId, vistaDaEquipe)
    },
  }
}

export const area = definirArea('analise', criar)

declare module '../nucleo/areas' {
  interface Areas {
    analise: ReturnType<typeof criar>
  }
}
