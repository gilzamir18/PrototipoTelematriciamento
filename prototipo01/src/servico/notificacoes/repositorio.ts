import { colecao } from '../nucleo/colecao'

/** Tipos de notificação gerados pelas transições do fluxo de matriciamento (US 139–141). */
export type TipoDeNotificacao =
  | 'ENVIO_RECEBIDO'
  | 'RESPOSTA_INFORMACOES'
  | 'PEDIDO_DE_INFORMACOES'
  | 'DEVOLUCAO'
  | 'CASO_AGENDADO'
  | 'HORARIO_DO_CASO_ALTERADO'
  | 'REUNIAO_REAGENDADA'
  | 'REUNIAO_CANCELADA'
  | 'CASO_RETIRADO_DA_REUNIAO'
  | 'CASO_NAO_DISCUTIDO'
  | 'CASO_CONCLUIDO'
  | 'INCLUIDO_NA_COMPOSICAO'
  | 'CASO_INCLUIDO_NA_REUNIAO'

/**
 * Notificação destinada a uma Conta específica (US 138–142).
 * Sem e-mail nem push: exibida apenas no sino da plataforma.
 */
export interface Notificacao {
  id: string
  contaId: string
  tipo: TipoDeNotificacao
  /** Mensagem clara em pt-BR, sem vazar dados privados de outros Casos para a UBS. */
  texto: string
  /** Rota no aplicativo para o Caso ou a Reunião (ex.: `/solicitacoes/:casoId/caso`, `/equipe/casos/:casoId`, `/agenda/:reuniaoId`). */
  destino: string
  lida: boolean
  criadaEm: string
  lidaEm: string | null
}

export const notificacoes = colecao<Notificacao>('notificacoes')
