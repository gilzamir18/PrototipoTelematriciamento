import { UsersIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaContas } from './TelaContas'

/** Cadastro de Contas (US 16, 17, 19, 21, 22). Os Matriciadores ficam na tela da Equipe. */
export const rotas: RotaDeTela[] = [{ caminho: 'contas', perfis: ['ADMINISTRADOR', 'COORDENADOR_RAPS'], tela: <TelaContas /> }]

export const menu: ItemDeMenu[] = [
  { rotulo: 'Contas', para: '/contas', icone: UsersIcon, ordem: 76, grupo: 'principal', perfis: ['ADMINISTRADOR', 'COORDENADOR_RAPS'] },
]
