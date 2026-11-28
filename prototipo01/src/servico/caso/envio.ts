/**
 * Regras do Envio da Solicitação (spec #1, "Solicitação"; US 59–64) que não dependem de sessão:
 * o que falta nas 6 etapas e o protocolo `MAT-<ano>-<sequencial de 4 dígitos>`.
 */
import type { Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { situacaoDasEtapas } from './etapas'
import { casos, type Solicitacao } from './repositorio'

/**
 * Obrigatórios que faltam em qualquer das 6 etapas (a confirmação da etapa 6 é um deles), na ordem
 * do assistente. Chave `<etapa>.<campo>`; a mensagem diz a etapa, para a lista do que falta.
 */
export function faltaParaEnviar(solicitacao: Solicitacao): Record<string, string> {
  const falta: Record<string, string> = {}
  for (const etapa of situacaoDasEtapas(solicitacao)) {
    for (const [campo, mensagem] of Object.entries(etapa.pendencias)) {
      falta[`${etapa.numero}.${campo}`] = `Etapa ${etapa.numero} (${etapa.titulo}): ${mensagem}`
    }
  }
  return falta
}

/** `MAT-<ano>-0001`, … : o seguinte ao maior protocolo já dado no ano corrente. */
export function proximoProtocolo(ctx: Contexto): string {
  const prefixo = `MAT-${hoje(ctx).slice(0, 4)}-`
  const ultimo = Math.max(
    0,
    ...casos
      .listar(ctx)
      .flatMap((caso) => (caso.protocolo?.startsWith(prefixo) ? [Number(caso.protocolo.slice(prefixo.length))] : [])),
  )
  return `${prefixo}${String(ultimo + 1).padStart(4, '0')}`
}
