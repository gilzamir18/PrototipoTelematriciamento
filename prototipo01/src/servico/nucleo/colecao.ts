import type { Contexto } from './contexto'

/**
 * Coleção de registros guardada no armazenamento sob a chave `colecao:<nome>`.
 * Cada área declara as suas coleções no seu `repositorio.ts`; outras áreas podem ler essas
 * coleções, mas só a área dona grava nelas (fora os dados de demonstração).
 */
export interface Colecao<T extends { id: string }> {
  listar(ctx: Contexto): T[]
  obter(ctx: Contexto, id: string): T | undefined
  /** Insere ou substitui pelo `id`. */
  gravar(ctx: Contexto, registro: T): void
  remover(ctx: Contexto, id: string): void
}

export function colecao<T extends { id: string }>(nome: string): Colecao<T> {
  const chave = `colecao:${nome}`
  const listar = (ctx: Contexto) => ctx.armazenamento.ler<T[]>(chave) ?? []
  return {
    listar,
    obter: (ctx, id) => listar(ctx).find((registro) => registro.id === id),
    gravar: (ctx, registro) => {
      const registros = listar(ctx)
      const posicao = registros.findIndex((existente) => existente.id === registro.id)
      if (posicao === -1) registros.push(registro)
      else registros[posicao] = registro
      ctx.armazenamento.gravar(chave, registros)
    },
    remover: (ctx, id) =>
      ctx.armazenamento.gravar(
        chave,
        listar(ctx).filter((registro) => registro.id !== id),
      ),
  }
}
