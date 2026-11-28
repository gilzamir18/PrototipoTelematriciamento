import { Building2Icon, MapPinIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaRegioes } from './TelaRegioes'
import { TelaUnidadesDeSaude } from './TelaUnidadesDeSaude'

/** Cadastros da rede pelo Administrador do sistema (US 14, 15). */
export const rotas: RotaDeTela[] = [
  { caminho: 'administracao/regioes', perfis: ['ADMINISTRADOR'], tela: <TelaRegioes /> },
  { caminho: 'administracao/unidades-de-saude', perfis: ['ADMINISTRADOR'], tela: <TelaUnidadesDeSaude /> },
]

export const menu: ItemDeMenu[] = [
  { rotulo: 'Regiões', para: '/administracao/regioes', icone: MapPinIcon, ordem: 70, grupo: 'principal', perfis: ['ADMINISTRADOR'] },
  {
    rotulo: 'Unidades de Saúde',
    para: '/administracao/unidades-de-saude',
    icone: Building2Icon,
    ordem: 71,
    grupo: 'principal',
    perfis: ['ADMINISTRADOR'],
  },
]
