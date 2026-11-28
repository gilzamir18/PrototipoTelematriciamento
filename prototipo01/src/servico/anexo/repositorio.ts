import { colecao } from '../nucleo/colecao'

/** Onde o Anexo entra na Solicitação: genograma e ecomapa na etapa 4 (pág. 14), os demais na 6 (pág. 16). */
export type CategoriaDoAnexo = 'GENOGRAMA' | 'ECOMAPA' | 'OUTRO'

/** Formatos aceitos na Solicitação (spec #1, "Anexos"). */
export type FormatoDoAnexo = 'PDF' | 'PNG' | 'JPG'

/**
 * Arquivo anexado à Solicitação de um Caso. O protótipo guarda só os metadados (nome, tipo,
 * tamanho, quem enviou e quando), nunca o conteúdo.
 */
export interface Anexo {
  id: string
  casoId: string
  categoria: CategoriaDoAnexo
  nome: string
  tipo: FormatoDoAnexo
  /** Em bytes. */
  tamanho: number
  enviadoPor: string
  enviadoEm: string
}

export const anexos = colecao<Anexo>('anexos')
