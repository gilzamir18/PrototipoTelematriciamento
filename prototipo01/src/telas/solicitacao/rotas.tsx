import { SquarePenIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaCasoDaUbs } from './TelaCasoDaUbs'
import { TelaResumoDaSolicitacao } from './TelaResumoDaSolicitacao'
import { TelaSolicitacao } from './TelaSolicitacao'
import { TelaSolicitacoes } from './TelaSolicitacoes'

/** Solicitação (pré-matriciamento) do Profissional da UBS. `solicitacoes/nova` cai em `:id = nova`. */
export const rotas: RotaDeTela[] = [
  { caminho: 'solicitacoes', perfis: ['PROFISSIONAL_UBS'], tela: <TelaSolicitacoes /> },
  { caminho: 'solicitacoes/:id', perfis: ['PROFISSIONAL_UBS'], tela: <TelaSolicitacao /> },
  { caminho: 'solicitacoes/:id/resumo', perfis: ['PROFISSIONAL_UBS'], tela: <TelaResumoDaSolicitacao /> },
  { caminho: 'solicitacoes/:id/caso', perfis: ['PROFISSIONAL_UBS'], tela: <TelaCasoDaUbs /> },
]

export const menu: ItemDeMenu[] = [
  {
    rotulo: 'Solicitações',
    para: '/solicitacoes',
    icone: SquarePenIcon,
    ordem: 10,
    grupo: 'principal',
    perfis: ['PROFISSIONAL_UBS'],
    ativoNasSubrotas: true,
  },
]
