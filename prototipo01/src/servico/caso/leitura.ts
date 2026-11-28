/**
 * Como um Caso é mostrado para leitura (spec #1, US 30, 65, 66): a linha das listas da UBS e o Caso
 * aberto nas abas. Não depende de sessão: cada operação confere quem vê o Caso e só depois chama
 * estas funções, que servem tanto à UBS quanto à Equipe de matriciamento.
 */
import type { Contexto } from '../nucleo/contexto'
import { hoje, idadeEm } from '../nucleo/datas'
import { contas } from '../contas/repositorio'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { equipesDeSaudeDaFamilia, unidades } from '../organizacao/repositorio'
import { usuariosSus } from '../usuario-sus/repositorio'
import { completarSolicitacao } from './etapas'
import { rotuloDoEstado, type EstadoDoCaso, type MotivoDaConclusao } from './maquina-de-estados'
import { pedidosParaLeitura, type PedidoDeInformacoesParaLeitura } from './pedido-de-informacoes'
import type { Caso, ClassificacaoDeRisco, Solicitacao } from './repositorio'

/** Uma linha de "Minhas Solicitações" (pág. 10) e de "Acompanhar Casos". */
export interface CasoDaUbs {
  casoId: string
  estado: EstadoDoCaso
  motivoDaConclusao: MotivoDaConclusao | null
  /** O estado em linguagem simples (US 65). */
  rotuloDoEstado: string
  /** O que a UBS faz ou espera agora; `null` quando não há mais nada a fazer. */
  proximaAcao: string | null
  protocolo: string | null
  dataDaSolicitacao: string | null
  /** A síntese da etapa 5 ou, se vazia, o Motivo do matriciamento; `null` se nenhum foi escrito. */
  tema: string | null
  /** Iniciais e idade, como fora do cadastro (ex.: `R.C.B. (55 anos)`). */
  usuarioSus: string | null
  /** Equipe solicitante (eSF). */
  esf: string | null
  alteradoEm: string
}

/**
 * O Caso aberto só para leitura (US 66): o cabeçalho da tela do Caso (pág. 18) e a Solicitação
 * inteira, para as abas Resumo do caso, História e intervenções, Família e território e Avaliação
 * da equipe. Os Anexos vêm da área `anexo`.
 */
export interface CasoParaLeitura {
  casoId: string
  estado: EstadoDoCaso
  motivoDaConclusao: MotivoDaConclusao | null
  rotuloDoEstado: string
  proximaAcao: string | null
  protocolo: string | null
  /** Id do Caso de origem quando este Caso é derivado de outro (ADR 0008). */
  casoDeOrigemId: string | null
  /** UBS de origem. */
  ubs: { id: string; nome: string }
  /** Equipe solicitante. */
  esf: { id: string; nome: string } | null
  /** Serviço matriciador: a Equipe de matriciamento, pelo nome do CAPS. */
  equipe: { id: string; nome: string } | null
  usuarioSus: { iniciais: string; idade: number } | null
  dataDaSolicitacao: string | null
  /** Instante do Envio, se já foi enviado. */
  enviadoEm: string | null
  classificacaoDeRisco: ClassificacaoDeRisco | null
  solicitacao: Solicitacao
  /** Pedidos de informações da Equipe e respostas da UBS, do mais antigo ao mais recente (US 67, 79). */
  pedidosDeInformacoes: PedidoDeInformacoesParaLeitura[]
  /** As orientações da Equipe, quando o Caso foi devolvido (US 68), com quem devolveu e quando. */
  devolucao: { orientacoes: string; por: string; em: string } | null
  /** Quem concluiu o Caso em Acompanhamento e quando (US 136, 137); `null` na Devolução ou antes de concluir. */
  conclusao: { por: string; em: string } | null
}

/** Próxima ação da UBS em cada estado (US 30), na coluna "Próxima ação". */
const PROXIMA_ACAO_DA_UBS: Record<EstadoDoCaso, string | null> = {
  RASCUNHO: 'Completar e enviar a Solicitação',
  ENVIADO: 'Aguardar a Equipe de matriciamento abrir o Caso',
  EM_ANALISE: 'Aguardar o retorno da Equipe de matriciamento',
  AGUARDANDO_INFORMACOES: 'Responder ao pedido de informações da Equipe',
  REUNIAO_AGENDADA: 'Participar da Reunião de matriciamento',
  EM_ACOMPANHAMENTO: 'Cumprir os Encaminhamentos pactuados',
  CONCLUIDO: null,
}

export function proximaAcaoDaUbs(estado: EstadoDoCaso, motivo: MotivoDaConclusao | null): string | null {
  if (estado === 'CONCLUIDO' && motivo === 'DEVOLVIDO') return 'Seguir as orientações da Equipe'
  return PROXIMA_ACAO_DA_UBS[estado]
}

const PARTICULAS = ['da', 'de', 'do', 'das', 'dos', 'e']

/** `Maria da Silva Santos` → `M.S.S.` */
function iniciais(nome: string): string {
  return nome
    .split(/\s+/)
    .filter((parte) => parte && !PARTICULAS.includes(parte.toLowerCase()))
    .map((parte) => `${parte[0].toUpperCase()}.`)
    .join('')
}

function usuarioPorIniciais(ctx: Contexto, usuarioSusId: string | null) {
  const usuario = usuarioSusId ? usuariosSus.obter(ctx, usuarioSusId) : undefined
  return usuario ? { iniciais: iniciais(usuario.nome), idade: idadeEm(usuario.dataDeNascimento, hoje(ctx)) } : null
}

function nomeDaEquipe(ctx: Contexto, equipeId: string | null) {
  const equipe = equipeId ? equipesDeMatriciamento.obter(ctx, equipeId) : undefined
  const caps = equipe && unidades.obter(ctx, equipe.capsId)
  return equipe && caps ? { id: equipe.id, nome: caps.nome } : null
}

function enviadoEm(caso: Caso): string | null {
  return caso.historico.find((evento) => evento.acao === 'ENVIAR')?.em ?? null
}

function conclusaoDoCaso(ctx: Contexto, caso: Caso): { por: string; em: string } | null {
  if (caso.estado !== 'CONCLUIDO' || caso.motivoDaConclusao !== 'CONCLUIDO') return null
  const evento = [...caso.historico].reverse().find((item) => item.acao === 'CONCLUIR')
  if (!evento) return null
  return { por: contas.obter(ctx, evento.contaId)?.nome ?? 'Conta removida', em: evento.em }
}

export function casoDaUbsParaLista(ctx: Contexto, caso: Caso): CasoDaUbs {
  const { identificacao, avaliacao } = completarSolicitacao(caso.solicitacao)
  const usuario = usuarioPorIniciais(ctx, identificacao.usuarioSusId)
  const esf = identificacao.esfId ? equipesDeSaudeDaFamilia.obter(ctx, identificacao.esfId) : undefined
  return {
    casoId: caso.id,
    estado: caso.estado,
    motivoDaConclusao: caso.motivoDaConclusao,
    rotuloDoEstado: rotuloDoEstado(caso.estado, caso.motivoDaConclusao),
    proximaAcao: proximaAcaoDaUbs(caso.estado, caso.motivoDaConclusao),
    protocolo: caso.protocolo,
    dataDaSolicitacao: identificacao.dataDaSolicitacao,
    tema: avaliacao.sintese.trim() || identificacao.motivo.trim() || null,
    usuarioSus: usuario ? `${usuario.iniciais} (${usuario.idade} anos)` : null,
    esf: esf ? esf.nome : null,
    alteradoEm: caso.alteradoEm,
  }
}

export function casoParaLeitura(ctx: Contexto, caso: Caso): CasoParaLeitura {
  const solicitacao = completarSolicitacao(caso.solicitacao)
  const { identificacao } = solicitacao
  const ubs = unidades.obter(ctx, caso.ubsId)
  const esf = identificacao.esfId ? equipesDeSaudeDaFamilia.obter(ctx, identificacao.esfId) : undefined
  return {
    casoId: caso.id,
    estado: caso.estado,
    motivoDaConclusao: caso.motivoDaConclusao,
    rotuloDoEstado: rotuloDoEstado(caso.estado, caso.motivoDaConclusao),
    proximaAcao: proximaAcaoDaUbs(caso.estado, caso.motivoDaConclusao),
    protocolo: caso.protocolo,
    casoDeOrigemId: caso.casoDeOrigemId ?? null,
    ubs: { id: caso.ubsId, nome: ubs?.nome ?? '' },
    esf: esf ? { id: esf.id, nome: esf.nome } : null,
    equipe: nomeDaEquipe(ctx, identificacao.equipeId),
    usuarioSus: usuarioPorIniciais(ctx, identificacao.usuarioSusId),
    dataDaSolicitacao: identificacao.dataDaSolicitacao,
    enviadoEm: enviadoEm(caso),
    classificacaoDeRisco: identificacao.classificacaoDeRisco,
    solicitacao,
    pedidosDeInformacoes: pedidosParaLeitura(ctx, caso),
    devolucao: caso.devolucao
      ? {
          orientacoes: caso.devolucao.orientacoes,
          por: contas.obter(ctx, caso.devolucao.contaId)?.nome ?? 'Conta removida',
          em: caso.devolucao.em,
        }
      : null,
    conclusao: conclusaoDoCaso(ctx, caso),
  }
}
