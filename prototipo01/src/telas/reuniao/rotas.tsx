import { CalendarDaysIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaAgenda } from './TelaAgenda'

/** Agenda das Reuniões de matriciamento (US 101), de quem pode estar envolvido numa Reunião. */
const PERFIS = ['PROFISSIONAL_UBS', 'PROFISSIONAL_REFERENCIA', 'MATRICIADOR'] as const

export const rotas: RotaDeTela[] = [{ caminho: 'agenda', perfis: PERFIS, tela: <TelaAgenda /> }]

export const menu: ItemDeMenu[] = [
  { rotulo: 'Agenda', para: '/agenda', icone: CalendarDaysIcon, ordem: 20, grupo: 'principal', perfis: PERFIS },
]
