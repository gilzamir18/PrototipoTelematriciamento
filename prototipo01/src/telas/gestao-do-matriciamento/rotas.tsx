import type { RotaDeTela } from '@/navegacao/tipos'
import { TelaGestaoDoMatriciamento } from './TelaGestaoDoMatriciamento'

/**
 * "Gestão do matriciamento – <CAPS>" (pág. 18). A lista é a tela inicial da Equipe (`/equipe`,
 * em `telas/inicio`); aqui fica a mesma tela com um Caso aberto ao lado.
 */
export const rotas: RotaDeTela[] = [
  {
    caminho: 'equipe/casos/:casoId',
    perfis: ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR'],
    tela: <TelaGestaoDoMatriciamento />,
  },
]
