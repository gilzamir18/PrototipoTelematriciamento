import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Perfil } from '@/servico'

/** Perfis que veem uma rota ou item de menu. */
export type Perfis = readonly Perfil[] | 'todos'

/**
 * Uma tela atrás do login. Esconder a rota é só conveniência: a tela também chama uma operação
 * do serviço que recusa o Perfil errado (`SEM_PERMISSAO`).
 */
export interface RotaDeTela {
  /** Caminho sem a barra inicial, como no react-router: `ubs`, `casos/:id`. */
  caminho: string
  perfis: Perfis
  tela: ReactNode
}

export interface ItemDeMenu {
  rotulo: string
  para: string
  icone: LucideIcon
  /** Posição no menu; faixas reservadas por área em `prototipo01/README.md`. */
  ordem: number
  /** "principal" fica no alto; "secundario" fica abaixo do separador, antes de "Sair". */
  grupo: 'principal' | 'secundario'
  perfis: Perfis
  /** Fica ativo também nas telas abaixo de `para` (ex.: `/solicitacoes/:id`). Padrão: só em `para`. */
  ativoNasSubrotas?: boolean
}

/**
 * O que cada `src/telas/<area>/rotas.tsx` exporta. O roteador e o menu os encontram sozinhos
 * (`import.meta.glob`): para acrescentar telas, não é preciso editar nenhum arquivo central.
 */
export interface ModuloDeTelas {
  rotas?: RotaDeTela[]
  menu?: ItemDeMenu[]
}

export function permite(perfis: Perfis, perfil: Perfil): boolean {
  return perfis === 'todos' || perfis.includes(perfil)
}
