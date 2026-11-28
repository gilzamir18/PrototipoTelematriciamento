import { colecao } from '../nucleo/colecao'

/** Perfil fixo de uma Conta (GLOSSARY: Perfil; RN04). */
export type Perfil =
  | 'ADMINISTRADOR'
  | 'COORDENADOR_RAPS'
  | 'PROFISSIONAL_UBS'
  | 'PROFISSIONAL_REFERENCIA'
  | 'MATRICIADOR'

export const ROTULO_DO_PERFIL: Record<Perfil, string> = {
  ADMINISTRADOR: 'Administrador do sistema',
  COORDENADOR_RAPS: 'Coordenador da RAPS',
  PROFISSIONAL_UBS: 'Profissional da UBS',
  PROFISSIONAL_REFERENCIA: 'Profissional de Referência',
  MATRICIADOR: 'Matriciador',
}

/** Ordem de exibição dos Perfis (painel de Contas de demonstração, filtros). */
export const PERFIS: Perfil[] = [
  'PROFISSIONAL_UBS',
  'PROFISSIONAL_REFERENCIA',
  'MATRICIADOR',
  'COORDENADOR_RAPS',
  'ADMINISTRADOR',
]

/** Lista fixa de categorias profissionais (spec #1, "Organização, Contas e visibilidade"). */
export const CATEGORIAS_PROFISSIONAIS = [
  'Enfermeira(o)',
  'Médica(o)',
  'ACS',
  'Psiquiatra',
  'Psicóloga(o)',
  'Assistente social',
  'Terapeuta ocupacional',
  'Gestor(a)',
  'Outra',
] as const

export type CategoriaProfissional = (typeof CATEGORIAS_PROFISSIONAIS)[number]

interface DadosDaConta {
  id: string
  nome: string
  /** Único entre todas as Contas (RN13). */
  email: string
  /** Protótipo: senha em texto puro, sempre fictícia. */
  senha: string
  categoriaProfissional: CategoriaProfissional
  ativa: boolean
  /** Obrigatório quando `ativa` é falso: é mostrado a quem tenta entrar. */
  motivoInativacao?: string
  criadaEm: string
  /** Carimbos de criação e alteração (RNF06): Conta que cadastrou e a última que alterou. */
  criadaPor?: string
  alteradaEm?: string
  alteradaPor?: string
}

/** Conta com o vínculo que o seu Perfil exige (tabela "Perfil | Vínculo" da spec #1). */
export type Conta = DadosDaConta &
  (
    | { perfil: 'ADMINISTRADOR' }
    | { perfil: 'COORDENADOR_RAPS' }
    | { perfil: 'PROFISSIONAL_UBS'; ubsId: string; esfId: string }
    | { perfil: 'PROFISSIONAL_REFERENCIA'; capsId: string }
    | { perfil: 'MATRICIADOR'; equipeId: string }
  )

export const contas = colecao<Conta>('contas')
