import type { Contexto } from './contexto'

/**
 * Dados de demonstração de uma área: `src/servico/<area>/dados-demo.ts` exporta
 * `export const dadosDemo = definirDadosDemo({ ordem, versao, carregar })`.
 *
 * - `ordem`: os módulos carregam do menor para o maior; quem referencia registros de outra área
 *   carrega depois dela (faixas reservadas em `prototipo01/README.md`).
 * - `versao`: aumente quando mudar os dados ou o formato. O navegador que tiver dados de uma
 *   versão anterior recarrega tudo na próxima abertura, em vez de misturar formatos.
 * - `carregar`: grava os registros nas coleções. Datas sempre relativas a `ctx.relogio()`.
 */
export interface DadosDemo {
  ordem: number
  versao: number
  carregar(ctx: Contexto): void
}

export function definirDadosDemo(dados: DadosDemo): DadosDemo {
  return dados
}
