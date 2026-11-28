import { SquarePenIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaSolicitacao } from './TelaSolicitacao'
import { TelaSolicitacoes } from './TelaSolicitacoes'

/** Solicitação (pré-matriciamento) do Profissional da UBS. `solicitacoes/nova` cai em `:id = nova`. */
export const rotas: RotaDeTela[] = [
  { caminho: 'solicitacoes', perfis: ['PROFISSIONAL_UBS'], tela: <TelaSolicitacoes /> },
  { caminho: 'solicitacoes/:id', perfis: ['PROFISSIONAL_UBS'], tela: <TelaSolicitacao /> },
]

export const menu: ItemDeMenu[] = [
  {
    rotulo: 'Solicitações',
    para: '/solicitacoes',
    icone: SquarePenIcon,
    ordem: 10,
    grupo: 'principal',
    perfis: ['PROFISSIONAL_UBS'],
  },
]
