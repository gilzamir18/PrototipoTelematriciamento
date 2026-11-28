import type { Armazenamento } from '../armazenamento'

/**
 * O que o serviço recebe por injeção e repassa a cada área.
 * Produção: `localStorage`, relógio real e UUIDs. Testes: memória, relógio fixo e IDs determinísticos.
 */
export interface Contexto {
  armazenamento: Armazenamento
  /** Relógio injetável: nunca use `new Date()` dentro do serviço. */
  relogio: () => Date
  /** Gerador de IDs injetável para registros criados pelas operações. */
  gerarId: () => string
}

/** Instante atual em ISO 8601 (UTC), pelo relógio injetado. Use nos carimbos de criação e alteração (RNF06). */
export function agora(ctx: Contexto): string {
  return ctx.relogio().toISOString()
}

/** Instante `dias` dias antes do relógio (negativo = no futuro). Use nos dados de demonstração. */
export function diasAtras(ctx: Contexto, dias: number): string {
  return new Date(ctx.relogio().getTime() - dias * 24 * 60 * 60 * 1000).toISOString()
}
