import { contas, type Conta, type Perfil } from '../contas/repositorio'
import { colecao } from '../nucleo/colecao'
import type { Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import type { Sessao } from './tipos'

interface RegistroDeSessao {
  id: string
  contaId: string
  criadaEm: string
}

export const sessoes = colecao<RegistroDeSessao>('sessoes')

/**
 * Primeira linha de toda operação que recebe sessão: confere a sessão, a Conta ativa e o Perfil.
 * Devolve a Conta para a área conferir o vínculo (UBS, eSF, CAPS, Equipe) da regra dela.
 *
 * ```ts
 * const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
 * if (!autorizacao.ok) return autorizacao
 * const conta = autorizacao.dados
 * ```
 */
export function autorizar<P extends Perfil = Perfil>(
  ctx: Contexto,
  sessao: Sessao,
  perfis?: readonly P[],
): Resultado<Extract<Conta, { perfil: P }>> {
  const registro = sessoes.obter(ctx, sessao.id)
  const conta = registro && contas.obter(ctx, registro.contaId)
  if (!conta || !conta.ativa) {
    return falha(CODIGOS.SESSAO_INVALIDA, 'Sua sessão terminou. Entre novamente.')
  }
  if (perfis && !perfis.includes(conta.perfil as P)) {
    return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: esta função não está disponível para o seu Perfil.')
  }
  return sucesso(conta as Extract<Conta, { perfil: P }>)
}
