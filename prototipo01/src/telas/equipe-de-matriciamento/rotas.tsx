import { UsersIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaEquipeDeMatriciamento } from './TelaEquipeDeMatriciamento'

const PERFIS = ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR'] as const

export const rotas: RotaDeTela[] = [
  { caminho: 'equipe-de-matriciamento', perfis: PERFIS, tela: <TelaEquipeDeMatriciamento /> },
]

export const menu: ItemDeMenu[] = [
  { rotulo: 'Equipe de matriciamento', para: '/equipe-de-matriciamento', icone: UsersIcon, ordem: 30, grupo: 'principal', perfis: PERFIS },
]
