import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { notificacoes, type Notificacao, type TipoDeNotificacao } from './repositorio'

export type { TipoDeNotificacao } from './repositorio'

/** Uma notificação como o sino a exibe (US 138, 142). */
export interface NotificacaoParaLeitura {
  id: string
  tipo: TipoDeNotificacao
  texto: string
  destino: string
  lida: boolean
  criadaEm: string
  lidaEm: string | null
}

/** Resumo e lista de notificações da Conta autenticada, da mais recente à mais antiga. */
export interface ListaDeNotificacoes {
  naoLidas: number
  itens: NotificacaoParaLeitura[]
}

function paraLeitura(notificacao: Notificacao): NotificacaoParaLeitura {
  return {
    id: notificacao.id,
    tipo: notificacao.tipo,
    texto: notificacao.texto,
    destino: notificacao.destino,
    lida: notificacao.lida,
    criadaEm: notificacao.criadaEm,
    lidaEm: notificacao.lidaEm,
  }
}

function criar(ctx: Contexto) {
  return {
    /**
     * US 138: devolve o contador de não lidas e a lista das notificações da Conta autenticada,
     * ordenadas da mais recente à mais antiga.
     */
    listar(sessao: Sessao): Resultado<ListaDeNotificacoes> {
      const autorizacao = autorizar(ctx, sessao)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      // Reverte antes de ordenar (sort estável) para desempatar mesmo instante pela mais recente.
      const daConta = notificacoes
        .listar(ctx)
        .filter((item) => item.contaId === conta.id)
        .reverse()
        .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
      const naoLidas = daConta.filter((item) => !item.lida).length
      return sucesso({ naoLidas, itens: daConta.map(paraLeitura) })
    },

    /**
     * US 142: marca como lida uma notificação da própria Conta. Idempotente se já estiver lida.
     * Recusa `NAO_ENCONTRADO` se inexistente e `SEM_PERMISSAO` se pertencer a outra Conta.
     */
    marcarComoLida(sessao: Sessao, notificacaoId: string): Resultado<NotificacaoParaLeitura> {
      const autorizacao = autorizar(ctx, sessao)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const existente = notificacoes.obter(ctx, notificacaoId)
      if (!existente) return falha(CODIGOS.NAO_ENCONTRADO, 'Notificação não encontrada.')
      if (existente.contaId !== conta.id) {
        return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: esta notificação pertence a outra Conta.')
      }
      if (existente.lida) return sucesso(paraLeitura(existente))
      const atualizada: Notificacao = { ...existente, lida: true, lidaEm: agora(ctx) }
      notificacoes.gravar(ctx, atualizada)
      return sucesso(paraLeitura(atualizada))
    },

    /** US 142: marca todas as notificações não lidas da própria Conta como lidas. */
    marcarTodasComoLidas(sessao: Sessao): Resultado<{ marcadas: number }> {
      const autorizacao = autorizar(ctx, sessao)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const em = agora(ctx)
      let marcadas = 0
      for (const item of notificacoes.listar(ctx)) {
        if (item.contaId === conta.id && !item.lida) {
          notificacoes.gravar(ctx, { ...item, lida: true, lidaEm: em })
          marcadas += 1
        }
      }
      return sucesso({ marcadas })
    },
  }
}

export const area = definirArea('notificacoes', criar)

declare module '../nucleo/areas' {
  interface Areas {
    notificacoes: ReturnType<typeof criar>
  }
}
