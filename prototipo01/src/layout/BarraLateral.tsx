import { HouseIcon } from 'lucide-react'
import { NavLink, useMatch } from 'react-router'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { Logo } from './Logo'

interface Props {
  nome: string
  slogan: string
  inicio: string
}

/** Barra lateral escura com logo e menu. O menu por Perfil chega no ticket #4. */
export function BarraLateral({ nome, slogan, inicio }: Props) {
  const { setOpenMobile } = useSidebar()
  const noInicio = useMatch({ path: inicio, end: true }) !== null
  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-6">
        <Logo nome={nome} slogan={slogan} />
      </SidebarHeader>
      <SidebarContent className="px-3">
        <nav aria-label="Menu principal">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={noInicio} size="lg" className="rounded-xl text-base">
                <NavLink to={inicio} end onClick={() => setOpenMobile(false)}>
                  <HouseIcon aria-hidden="true" />
                  <span>Início</span>
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </nav>
      </SidebarContent>
    </Sidebar>
  )
}
