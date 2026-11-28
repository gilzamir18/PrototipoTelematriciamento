/**
 * Backend simulado: único lugar com regras de negócio (spec #1, "Módulos").
 * TypeScript puro: não importa React nem toca no DOM.
 *
 * As operações ficam agrupadas por área (`servico.autenticacao`, `servico.organizacao`, …). Cada área
 * é uma pasta `src/servico/<area>/` com `area.ts` (operações), `repositorio.ts` (tipos e coleções),
 * `dados-demo.ts` (opcional) e testes `*.test.ts`. Este arquivo só monta o que encontrar:
 * para criar uma área nova, não é preciso editá-lo (ver `nucleo/areas.ts` e `prototipo01/README.md`).
 */
import type { Areas, DefinicaoDeArea } from './nucleo/areas'
import type { Contexto } from './nucleo/contexto'
import { garantirDadosDeDemonstracao } from './nucleo/carga-dados-demo'

export type { Resultado, Erro } from './resultado'
export type { Armazenamento } from './armazenamento'
export type { Sessao, ContaAtual } from './autenticacao/tipos'
export type { Perfil } from './contas/repositorio'
export type { ContaDeDemonstracao } from './autenticacao/area'
export { CODIGOS } from './resultado'

export type Dependencias = Contexto

/** O serviço inteiro: uma propriedade por área, com as operações dela. */
export type Servico = Areas

const modulos = import.meta.glob<{ area: DefinicaoDeArea }>('./*/area.ts', { eager: true })

export function criarServico(dependencias: Dependencias): Servico {
  garantirDadosDeDemonstracao(dependencias)
  const servico: Record<string, unknown> = {}
  for (const { area } of Object.values(modulos)) servico[area.nome] = area.criar(dependencias)
  return servico as unknown as Servico
}
