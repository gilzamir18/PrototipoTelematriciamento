import { colecao } from '../nucleo/colecao'

/**
 * Equipe de matriciamento: no máximo uma ativa por CAPS (ADR 0006). O Profissional de Referência
 * é o do CAPS; os Matriciadores são as Contas com `equipeId` desta Equipe.
 */
export interface EquipeDeMatriciamento {
  id: string
  nome: string
  capsId: string
  ativa: boolean
}

export const equipesDeMatriciamento = colecao<EquipeDeMatriciamento>('equipes-matriciamento')
