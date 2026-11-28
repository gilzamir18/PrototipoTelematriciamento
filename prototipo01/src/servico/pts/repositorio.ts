import { colecao } from '../nucleo/colecao'

/** Situação da gravação do PTS: rascunho (pode ter campos vazios) ou definitivo (todos os 5 obrigatórios). */
export type SituacaoDoPts = 'RASCUNHO' | 'DEFINITIVO'

/** Os cinco campos do Projeto Terapêutico Singular (pág. 30; US 131). */
export interface CamposDoPts {
  /** 1. Diagnóstico (situação de saúde e necessidades) — até 1.000 caracteres. */
  diagnostico: string
  /** 2. Objetivos do cuidado — até 500 caracteres. */
  objetivosDoCuidado: string
  /** 3. Metas e ações (o que será feito, por quem e quando) — até 1.000 caracteres. */
  metasEAcoes: string
  /** 4. Responsabilidades — até 500 caracteres. */
  responsabilidades: string
  /** 5. Avaliação e revisão — até 500 caracteres. */
  avaliacaoERevisao: string
}

export type CampoDoPts = keyof CamposDoPts

/**
 * Projeto Terapêutico Singular (PTS) de um Caso (GLOSSARY; spec #1; US 130–133, 137):
 * há no máximo um PTS por Caso (`id` = `casoId`). Não há versões: vale a última gravação, com
 * carimbo de criação e alteração (RNF06).
 */
export interface Pts extends CamposDoPts {
  id: string
  casoId: string
  situacao: SituacaoDoPts
  criadoEm: string
  criadoPor: string
  alteradoEm: string
  alteradoPor: string
}

export const projetosTerapeuticos = colecao<Pts>('pts')
