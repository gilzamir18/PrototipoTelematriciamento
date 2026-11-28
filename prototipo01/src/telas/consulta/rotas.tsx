import { FolderSearchIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaCasoDaConsulta } from './TelaCasoDaConsulta'
import { TelaCasosDaRede } from './TelaCasosDaRede'

/** Consulta do Coordenador da RAPS (US 23, 24): os Casos de todas as Regiões, só para leitura. */
export const rotas: RotaDeTela[] = [
  { caminho: 'coordenacao/casos', perfis: ['COORDENADOR_RAPS'], tela: <TelaCasosDaRede /> },
  { caminho: 'coordenacao/casos/:casoId', perfis: ['COORDENADOR_RAPS'], tela: <TelaCasoDaConsulta /> },
]

export const menu: ItemDeMenu[] = [
  {
    rotulo: 'Casos',
    para: '/coordenacao/casos',
    icone: FolderSearchIcon,
    ordem: 60,
    grupo: 'principal',
    perfis: ['COORDENADOR_RAPS'],
    ativoNasSubrotas: true,
  },
]
