/**
 * Conclusão do Caso (spec #1, US 136, 137; RF24): o Profissional de Referência conclui um Caso em
 * Acompanhamento (`EM_ACOMPANHAMENTO` → `CONCLUIDO`, motivo `CONCLUIDO`) via `aplicar`. Depois de
 * concluído, o Caso e o PTS ficam só para leitura.
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { aplicar } from '../caso/aplicar'
import { perfisDaAcao } from '../caso/maquina-de-estados'
import { casos, type Caso } from '../caso/repositorio'
import { casoVisivel } from '../caso/visibilidade'
import type { Conta } from '../contas/repositorio'
import type { Contexto } from '../nucleo/contexto'
import { sucesso, type Resultado } from '../resultado'
import { notificarConclusao } from '../notificacoes/emitir'

type ContaDaEquipe = Extract<Conta, { perfil: 'PROFISSIONAL_REFERENCIA' | 'MATRICIADOR' }>

/**
 * Executa a transição `EM_ACOMPANHAMENTO` → `CONCLUIDO` (`motivoDaConclusao: 'CONCLUIDO'`),
 * conferindo Perfil, vínculo com a Equipe do Caso e máquina de estados.
 */
export function concluirCaso<T>(
  ctx: Contexto,
  sessao: Sessao,
  casoId: string,
  formatar: (ctx: Contexto, caso: Caso, conta: ContaDaEquipe) => T,
): Resultado<T> {
  const autorizacao = autorizar(ctx, sessao, perfisDaAcao('CONCLUIR'))
  if (!autorizacao.ok) return autorizacao
  const conta = autorizacao.dados as ContaDaEquipe
  const acesso = casoVisivel(ctx, conta, casoId)
  if (!acesso.ok) return acesso
  const concluido = aplicar(ctx, acesso.dados, 'CONCLUIR', conta.id)
  if (!concluido.ok) return concluido
  casos.gravar(ctx, concluido.dados)
  notificarConclusao(ctx, concluido.dados)
  return sucesso(formatar(ctx, concluido.dados, conta))
}
