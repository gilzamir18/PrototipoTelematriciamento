import { ClipboardCheckIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaListaDePts } from './TelaListaDePts'
import { TelaPtsDoCaso } from './TelaPtsDoCaso'

const PERFIS_DO_PTS = ['PROFISSIONAL_UBS', 'PROFISSIONAL_REFERENCIA', 'MATRICIADOR', 'COORDENADOR_RAPS'] as const

/** Projeto Terapêutico Singular — PTS (US 23, 130–133, 137). */
export const rotas: RotaDeTela[] = [
  { caminho: 'pts', perfis: PERFIS_DO_PTS, tela: <TelaListaDePts /> },
  { caminho: 'pts/:casoId', perfis: PERFIS_DO_PTS, tela: <TelaPtsDoCaso /> },
]

export const menu: ItemDeMenu[] = [
  {
    rotulo: 'PTS',
    para: '/pts',
    icone: ClipboardCheckIcon,
    ordem: 50,
    grupo: 'principal',
    perfis: PERFIS_DO_PTS,
    ativoNasSubrotas: true,
  },
]
