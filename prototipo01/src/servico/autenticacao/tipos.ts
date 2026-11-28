import type { Perfil } from '../contas/repositorio'

/** Sessão aberta pelo login. As telas a guardam e a repassam a toda operação. */
export interface Sessao {
  id: string
}

/** Identificação da Conta logada, mostrada no topo de todas as telas (US 13). */
export interface ContaAtual {
  id: string
  nome: string
  email: string
  perfil: Perfil
  perfilRotulo: string
  categoriaProfissional: string
  /** UBS (Profissional da UBS) ou CAPS (Profissional de Referência e Matriciador); nula nos outros Perfis. */
  unidade: { id: string; nome: string; tipo: 'UBS' | 'CAPS' } | null
}
