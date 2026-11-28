import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useSessao, useSessaoAutenticada } from '@/contexto-sessao'
import { Layout } from '@/layout/Layout'
import { INICIO_DO_PERFIL } from './perfis'
import { TelaSemPermissao } from './TelaSemPermissao'
import { permite, type Perfis } from './tipos'

/** Tudo atrás do login: sem sessão válida, vai para `/entrar` e volta depois ao endereço pedido. */
export function AreaAutenticada() {
  const { conta } = useSessao()
  const local = useLocation()
  if (!conta) return <Navigate to="/entrar" replace state={{ de: local.pathname + local.search }} />
  return <Layout conta={conta} />
}

export function IrParaInicio() {
  const { conta } = useSessaoAutenticada()
  return <Navigate to={INICIO_DO_PERFIL[conta.perfil]} replace />
}

/** Rota de outro Perfil: "sem permissão" já na navegação. O serviço também recusa (US 8). */
export function ExigirPerfil({ perfis, children }: { perfis: Perfis; children: ReactNode }) {
  const { conta } = useSessaoAutenticada()
  return permite(perfis, conta.perfil) ? children : <TelaSemPermissao />
}
