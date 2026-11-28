/**
 * Carga dos dados de demonstração na primeira abertura e no botão "Restaurar" (spec #1, "Módulos").
 * Separado de `dados-demo.ts` para que os módulos de dados de cada área não o importem (evita ciclo).
 */
import type { Contexto } from './contexto'
import type { DadosDemo } from './dados-demo'

const CHAVE_VERSAO = 'dados-demo:versao'

// Descobre os módulos de cada área sem um arquivo central para editar.
const modulos = import.meta.glob<{ dadosDemo: DadosDemo }>(['../*/dados-demo.ts', '!./dados-demo.ts'], {
  eager: true,
})

function ordenados() {
  return Object.entries(modulos)
    .map(([caminho, modulo]) => ({ area: caminho.split('/')[1], ...modulo.dadosDemo }))
    .sort((a, b) => a.ordem - b.ordem || a.area.localeCompare(b.area))
}

/** Identifica o conjunto atual de dados de demonstração (áreas e versões). */
function versaoAtual(): string {
  return ordenados()
    .map(({ area, versao }) => `${area}@${versao}`)
    .join(',')
}

/** Apaga todo o estado (inclusive sessões) e carrega os dados de demonstração. */
export function restaurarDadosDeDemonstracao(ctx: Contexto): void {
  ctx.armazenamento.limpar()
  for (const modulo of ordenados()) modulo.carregar(ctx)
  ctx.armazenamento.gravar(CHAVE_VERSAO, versaoAtual())
}

/** Na primeira abertura, ou se os dados guardados forem de outra versão, carrega os de demonstração. */
export function garantirDadosDeDemonstracao(ctx: Contexto): void {
  if (ctx.armazenamento.ler<string>(CHAVE_VERSAO) !== versaoAtual()) restaurarDadosDeDemonstracao(ctx)
}
