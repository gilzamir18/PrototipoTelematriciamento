/**
 * Backend simulado: único lugar com regras de negócio (spec #1, "Módulos").
 * TypeScript puro: não importa React nem toca no DOM. As operações ficam agrupadas por área
 * (`servico.sistema`, `servico.autenticacao`, …) e devolvem sempre um `Resultado`.
 */
import type { Armazenamento } from './armazenamento'
import { sucesso, type Resultado } from './resultado'

export type { Resultado } from './resultado'
export type { Armazenamento } from './armazenamento'

export interface Dependencias {
  armazenamento: Armazenamento
  /** Relógio injetável: os testes fixam a data; as datas dos dados de demonstração são relativas a ele. */
  relogio: () => Date
  /** Gerador de IDs injetável: os testes usam IDs determinísticos. */
  gerarId: () => string
}

export interface IdentificacaoDoSistema {
  nome: string
  slogan: string
  aviso: string
  /** Instante atual em ISO 8601 (UTC), pelo relógio injetado. */
  agora: string
}

export function criarServico(dependencias: Dependencias) {
  const { relogio } = dependencias
  return {
    sistema: {
      identificar(): Resultado<IdentificacaoDoSistema> {
        return sucesso({
          nome: 'Telematriciamento',
          slogan: 'Apoio compartilhado para o cuidado',
          aviso: 'Protótipo — todos os dados são fictícios',
          agora: relogio().toISOString(),
        })
      },
    },
  }
}

export type Servico = ReturnType<typeof criarServico>
