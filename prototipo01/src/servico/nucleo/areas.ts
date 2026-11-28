import type { Contexto } from './contexto'

/**
 * Registro das áreas do serviço (`servico.autenticacao`, `servico.organizacao`, …).
 *
 * Cada área vive em `src/servico/<area>/area.ts` e acrescenta a si mesma a esta interface por
 * "module augmentation", sem editar este arquivo:
 *
 * ```ts
 * function criar(ctx: Contexto) { return { operacao(sessao: Sessao) { … } } }
 * export const area = definirArea('minhaArea', criar)
 * declare module '../nucleo/areas' {
 *   interface Areas { minhaArea: ReturnType<typeof criar> }
 * }
 * ```
 *
 * O `criarServico` encontra os `area.ts` sozinho (`import.meta.glob`).
 */
// oxlint-disable-next-line typescript/no-empty-interface -- preenchida por cada área
export interface Areas {}

export interface DefinicaoDeArea<N extends keyof Areas = keyof Areas> {
  nome: N
  criar: (ctx: Contexto) => Areas[N]
}

export function definirArea<N extends keyof Areas>(nome: N, criar: (ctx: Contexto) => Areas[N]): DefinicaoDeArea<N> {
  return { nome, criar }
}
