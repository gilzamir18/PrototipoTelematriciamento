import { colecao } from '../nucleo/colecao'

/**
 * Usuário do SUS: cadastro único, compartilhado entre as UBS (spec #1, "Organização, Contas e
 * visibilidade"). Não tem Conta. Fora do cadastro, aparece por iniciais e idade.
 */
export interface UsuarioSus {
  id: string
  /** Identificador local gerado pelo serviço: `US-000123`. */
  identificador: string
  nome: string
  /** `AAAA-MM-DD`. */
  dataDeNascimento: string
  /** Município de residência. */
  municipio: string
  /** Opcional e só mascarado (três dígitos seguidos de `X`): o protótipo nunca guarda um documento real. */
  cpfCns: string | null
  criadoEm: string
  criadoPor: string
  alteradoEm: string
  alteradoPor: string
}

export const usuariosSus = colecao<UsuarioSus>('usuarios-sus')
