import type { Lado } from '@/layout/lado'
import type { Perfil } from '@/servico'

/** Tela inicial de cada Perfil (US 6). As rotas estão em `src/telas/inicio/rotas.tsx`. */
export const INICIO_DO_PERFIL: Record<Perfil, string> = {
  PROFISSIONAL_UBS: '/ubs',
  PROFISSIONAL_REFERENCIA: '/equipe',
  MATRICIADOR: '/equipe',
  COORDENADOR_RAPS: '/coordenacao',
  ADMINISTRADOR: '/administracao',
}

/** Cor do tema: roxo para a Equipe de matriciamento, azul para os demais. */
export const LADO_DO_PERFIL: Record<Perfil, Lado> = {
  PROFISSIONAL_UBS: 'ubs',
  PROFISSIONAL_REFERENCIA: 'equipe',
  MATRICIADOR: 'equipe',
  COORDENADOR_RAPS: 'ubs',
  ADMINISTRADOR: 'ubs',
}
