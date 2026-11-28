import { HouseIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaInicioEquipe } from './TelaInicioEquipe'
import { TelaInicioUbs } from './TelaInicioUbs'
import { TelaPanorama } from './TelaPanorama'

/** Tela inicial de cada Perfil (US 6). Os caminhos são os de `INICIO_DO_PERFIL`. */
export const rotas: RotaDeTela[] = [
  { caminho: 'ubs', perfis: ['PROFISSIONAL_UBS'], tela: <TelaInicioUbs /> },
  { caminho: 'equipe', perfis: ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR'], tela: <TelaInicioEquipe /> },
  {
    caminho: 'coordenacao',
    perfis: ['COORDENADOR_RAPS'],
    tela: (
      <TelaPanorama
        titulo="Coordenação da RAPS"
        descricao="Regiões, Unidades de Saúde e Equipes de matriciamento da rede, só para consulta."
      />
    ),
  },
  {
    caminho: 'administracao',
    perfis: ['ADMINISTRADOR'],
    tela: (
      <TelaPanorama
        titulo="Administração do sistema"
        descricao="Regiões, Unidades de Saúde e Equipes de matriciamento cadastradas."
      />
    ),
  },
]

const inicio = (para: string, perfis: ItemDeMenu['perfis']): ItemDeMenu => ({
  rotulo: 'Início',
  para,
  icone: HouseIcon,
  ordem: 0,
  grupo: 'principal',
  perfis,
})

export const menu: ItemDeMenu[] = [
  inicio('/ubs', ['PROFISSIONAL_UBS']),
  inicio('/equipe', ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR']),
  inicio('/coordenacao', ['COORDENADOR_RAPS']),
  inicio('/administracao', ['ADMINISTRADOR']),
]
