import { CalendarDaysIcon, FolderSearchIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaCasoDaConsulta } from './TelaCasoDaConsulta'
import { TelaCasosDaRede } from './TelaCasosDaRede'
import { TelaReuniaoDaConsulta } from './TelaReuniaoDaConsulta'
import { TelaReunioesDaRede } from './TelaReunioesDaRede'

/** Consulta do Coordenador da RAPS (US 23, 24): Casos, Reuniões e Atas de todas as Regiões, só para leitura. */
export const rotas: RotaDeTela[] = [
  { caminho: 'coordenacao/casos', perfis: ['COORDENADOR_RAPS'], tela: <TelaCasosDaRede /> },
  { caminho: 'coordenacao/casos/:casoId', perfis: ['COORDENADOR_RAPS'], tela: <TelaCasoDaConsulta /> },
  { caminho: 'coordenacao/reunioes', perfis: ['COORDENADOR_RAPS'], tela: <TelaReunioesDaRede /> },
  { caminho: 'coordenacao/reunioes/:reuniaoId', perfis: ['COORDENADOR_RAPS'], tela: <TelaReuniaoDaConsulta /> },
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
  {
    rotulo: 'Reuniões e Atas',
    para: '/coordenacao/reunioes',
    icone: CalendarDaysIcon,
    ordem: 61,
    grupo: 'principal',
    perfis: ['COORDENADOR_RAPS'],
    ativoNasSubrotas: true,
  },
]
