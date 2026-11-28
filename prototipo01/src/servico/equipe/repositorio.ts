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

/**
 * Motivo gravado na Conta do Matriciador removido da Equipe (US 28): a Conta é inativada, não
 * apagada, e o que ele registrou continua citando o seu `id`.
 */
export function motivoDaRemocao(nomeDaEquipe: string, instante: string): string {
  const data = new Date(instante).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  return `Removido(a) da ${nomeDaEquipe} em ${data}.`
}
