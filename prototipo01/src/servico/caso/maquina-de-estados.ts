/**
 * Máquina de estados do Caso: ponto único (spec #1, "Máquina de estados do Caso").
 *
 * Toda operação que muda um Caso, de qualquer área, passa por `aplicar` (`aplicar.ts`), que consulta
 * `transicionar`: a tabela `TRANSICOES` diz de que estado cada ação parte, para onde vai e quais
 * Perfis podem fazê-la. As condições de cada linha (campos obrigatórios, vínculo com a UBS ou a
 * Equipe, Reunião AGENDADA…) ficam na operação, que só chama `aplicar` depois de conferi-las.
 *
 * Para acrescentar uma transição, inclua a linha em `TRANSICOES`; não espalhe `caso.estado = …`
 * pelas áreas. Ações que não mudam o estado (editar o rascunho, classificar) também ficam aqui, com
 * `para` igual a `de`, para que a tabela diga em que estados elas valem.
 */
import type { Perfil } from '../contas/repositorio'
import { falha, sucesso, type Resultado } from '../resultado'

export type EstadoDoCaso =
  | 'RASCUNHO'
  | 'ENVIADO'
  | 'EM_ANALISE'
  | 'AGUARDANDO_INFORMACOES'
  | 'REUNIAO_AGENDADA'
  | 'EM_ACOMPANHAMENTO'
  | 'CONCLUIDO'

/** Por que um Caso CONCLUIDO terminou: Devolução pela Equipe ou conclusão pelo Profissional de Referência. */
export type MotivoDaConclusao = 'DEVOLVIDO' | 'CONCLUIDO'

export type AcaoDoCaso =
  | 'CRIAR_SOLICITACAO'
  | 'EDITAR_SOLICITACAO'
  | 'ENVIAR'
  | 'ABRIR_PELA_EQUIPE'
  | 'CLASSIFICAR'
  | 'SOLICITAR_INFORMACOES'
  | 'RESPONDER_INFORMACOES'
  | 'DEVOLVER'
  | 'AGENDAR'
  | 'RETIRAR_DA_REUNIAO'
  | 'MARCAR_NAO_DISCUTIDO'
  | 'ENCERRAR_NA_REUNIAO'
  | 'CONCLUIR'

export interface Transicao {
  /** `null`: a ação cria o Caso. */
  de: EstadoDoCaso | null
  acao: AcaoDoCaso
  para: EstadoDoCaso
  /** Perfis que podem fazer a ação (coluna "Quem"); o vínculo é conferido pela operação. */
  perfis: readonly Perfil[]
  /** Só nas ações que levam a CONCLUIDO. */
  motivo?: MotivoDaConclusao
}

const UBS = ['PROFISSIONAL_UBS'] as const
const REFERENCIA = ['PROFISSIONAL_REFERENCIA'] as const
const EQUIPE = ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR'] as const

/** A tabela da spec, linha a linha. */
export const TRANSICOES: readonly Transicao[] = [
  { de: null, acao: 'CRIAR_SOLICITACAO', para: 'RASCUNHO', perfis: UBS },
  { de: 'RASCUNHO', acao: 'EDITAR_SOLICITACAO', para: 'RASCUNHO', perfis: UBS },
  { de: 'RASCUNHO', acao: 'ENVIAR', para: 'ENVIADO', perfis: UBS },
  { de: 'ENVIADO', acao: 'ABRIR_PELA_EQUIPE', para: 'EM_ANALISE', perfis: EQUIPE },
  { de: 'EM_ANALISE', acao: 'CLASSIFICAR', para: 'EM_ANALISE', perfis: EQUIPE },
  { de: 'EM_ANALISE', acao: 'SOLICITAR_INFORMACOES', para: 'AGUARDANDO_INFORMACOES', perfis: EQUIPE },
  { de: 'AGUARDANDO_INFORMACOES', acao: 'RESPONDER_INFORMACOES', para: 'EM_ANALISE', perfis: UBS },
  { de: 'EM_ANALISE', acao: 'DEVOLVER', para: 'CONCLUIDO', perfis: REFERENCIA, motivo: 'DEVOLVIDO' },
  { de: 'EM_ANALISE', acao: 'AGENDAR', para: 'REUNIAO_AGENDADA', perfis: REFERENCIA },
  { de: 'REUNIAO_AGENDADA', acao: 'RETIRAR_DA_REUNIAO', para: 'EM_ANALISE', perfis: REFERENCIA },
  { de: 'REUNIAO_AGENDADA', acao: 'MARCAR_NAO_DISCUTIDO', para: 'EM_ANALISE', perfis: EQUIPE },
  { de: 'REUNIAO_AGENDADA', acao: 'ENCERRAR_NA_REUNIAO', para: 'EM_ACOMPANHAMENTO', perfis: EQUIPE },
  { de: 'EM_ACOMPANHAMENTO', acao: 'CONCLUIR', para: 'CONCLUIDO', perfis: REFERENCIA, motivo: 'CONCLUIDO' },
]

/** Perfis que podem fazer a ação em algum estado: use no `autorizar` da operação. */
export function perfisDaAcao(acao: AcaoDoCaso): readonly Perfil[] {
  return [...new Set(TRANSICOES.filter((t) => t.acao === acao).flatMap((t) => t.perfis))]
}

export const CODIGOS_DO_CASO = {
  /** A ação não vale no estado atual do Caso (ex.: editar a Solicitação depois do Envio). */
  TRANSICAO_INVALIDA: 'TRANSICAO_INVALIDA',
  /** Envio com obrigatório faltando em alguma das 6 etapas ou sem a confirmação; ver `erro.campos`. */
  SOLICITACAO_INCOMPLETA: 'SOLICITACAO_INCOMPLETA',
  /** Envio numa Região sem Equipe de matriciamento ativa (US 62). */
  SEM_EQUIPE_ATIVA: 'SEM_EQUIPE_ATIVA',
  /** "Nova solicitação a partir deste Caso" fora de EM_ACOMPANHAMENTO/CONCLUIDO ou sem indicação de novo matriciamento (ADR 0008). */
  DERIVACAO_NAO_PERMITIDA: 'DERIVACAO_NAO_PERMITIDA',
} as const

/** Rótulo do estado em linguagem simples, como a UBS o vê (US 65). */
export function rotuloDoEstado(estado: EstadoDoCaso, motivo?: MotivoDaConclusao | null): string {
  if (estado === 'CONCLUIDO') return motivo === 'DEVOLVIDO' ? 'Devolvida' : 'Concluída'
  return ROTULO_DO_ESTADO[estado]
}

const ROTULO_DO_ESTADO: Record<Exclude<EstadoDoCaso, 'CONCLUIDO'>, string> = {
  RASCUNHO: 'Rascunho',
  ENVIADO: 'Enviada',
  EM_ANALISE: 'Em análise',
  AGUARDANDO_INFORMACOES: 'Aguardando sua resposta',
  REUNIAO_AGENDADA: 'Reunião agendada',
  EM_ACOMPANHAMENTO: 'Em acompanhamento',
}

/** Mensagem de recusa quando a ação não vale no estado atual. */
const RECUSA: Partial<Record<AcaoDoCaso, string>> = {
  EDITAR_SOLICITACAO: 'Esta Solicitação já foi enviada e agora é só para leitura.',
}

/**
 * Confere se `acao` vale no estado `de` (`null` para criar o Caso) e devolve a linha da tabela,
 * com o estado de destino e, se for o caso, o motivo da conclusão.
 */
export function transicionar(de: EstadoDoCaso | null, acao: AcaoDoCaso): Resultado<Transicao> {
  const transicao = TRANSICOES.find((t) => t.de === de && t.acao === acao)
  if (transicao) return sucesso(transicao)
  return falha(
    CODIGOS_DO_CASO.TRANSICAO_INVALIDA,
    RECUSA[acao] ??
      (de ? `Esta ação não está disponível para um Caso "${rotuloDoEstado(de)}".` : 'Esta ação precisa de um Caso.'),
  )
}
