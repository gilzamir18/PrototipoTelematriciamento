import { LogOutIcon } from 'lucide-react'
import { NavLink, useMatch, useNavigate } from 'react-router'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar'
import { useSessao } from '@/contexto-sessao'
import { menuDoPerfil } from '@/navegacao/rotas'
import type { ItemDeMenu } from '@/navegacao/tipos'
import type { Perfil } from '@/servico'
import { Logo } from './Logo'

interface Props {
  nome: string
  slogan: string
  perfil: Perfil
}

const CLASSE_DO_ITEM = 'h-auto min-h-10 rounded-xl py-2 text-base'

function ItemDoMenu({ item }: { item: ItemDeMenu }) {
  const { setOpenMobile } = useSidebar()
  const ativo = useMatch({ path: item.ativoNasSubrotas ? `${item.para}/*` : item.para, end: true }) !== null
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={ativo} className={CLASSE_DO_ITEM}>
        <NavLink to={item.para} end onClick={() => setOpenMobile(false)}>
          <item.icone aria-hidden="true" />
          <span>{item.rotulo}</span>
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function ItensDoMenu({ itens }: { itens: ItemDeMenu[] }) {
  return (
    <SidebarMenu>
      {itens.map((item) => (
        <ItemDoMenu key={item.para} item={item} />
      ))}
    </SidebarMenu>
  )
}

/** Barra lateral escura com logo e o menu do Perfil (US 7), com "Sair" no rodapé (US 5). */
export function BarraLateral({ nome, slogan, perfil }: Props) {
  const { sair } = useSessao()
  const navegar = useNavigate()
  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-6">
        <Logo nome={nome} slogan={slogan} />
      </SidebarHeader>
      <SidebarContent className="px-3">
        <nav aria-label="Menu principal" className="flex flex-col gap-2">
          <ItensDoMenu itens={menuDoPerfil(perfil, 'principal')} />
          <SidebarSeparator className="mx-0 my-2" />
          <ItensDoMenu itens={menuDoPerfil(perfil, 'secundario')} />
        </nav>
      </SidebarContent>
      <SidebarFooter className="px-3 pb-6">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className={CLASSE_DO_ITEM}
              onClick={() => {
                sair()
                navegar('/entrar', { replace: true })
              }}
            >
              <LogOutIcon aria-hidden="true" />
              <span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
