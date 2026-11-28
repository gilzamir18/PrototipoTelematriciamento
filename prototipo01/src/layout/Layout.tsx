import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useServico } from '@/contexto-servico'
import { LADO_DO_PERFIL } from '@/navegacao/perfis'
import type { ContaAtual } from '@/servico'
import { BarraLateral } from './BarraLateral'
import { FaixaPrototipo } from './FaixaPrototipo'
import { Identificacao } from './Identificacao'
import { Logo } from './Logo'
import { Sino } from './Sino'

/**
 * Layout das telas atrás do login: barra lateral com o menu do Perfil, faixa "Protótipo",
 * cabeçalho com o sino e a identificação da Conta. A cor (UBS azul, Equipe roxo) vem do Perfil.
 */
export function Layout({ conta }: { conta: ContaAtual }) {
  const resultado = useServico().sistema.identificar()
  if (!resultado.ok) throw new Error(resultado.erro.mensagem)
  const { nome, slogan, aviso } = resultado.dados
  const lado = LADO_DO_PERFIL[conta.perfil]

  // No <html>, para que o tema alcance também menus e diálogos renderizados em portal.
  useEffect(() => {
    document.documentElement.dataset.lado = lado
  }, [lado])

  return (
    <TooltipProvider>
      <SidebarProvider>
        <BarraLateral nome={nome} slogan={slogan} perfil={conta.perfil} />
        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-20 border-b bg-background">
            <FaixaPrototipo aviso={aviso} />
            <div className="flex h-14 items-center gap-2 px-3 sm:px-6">
              <SidebarTrigger className="md:hidden" />
              <Logo nome={nome} className="min-w-0 text-foreground md:hidden" />
              <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
                <Sino />
                <div aria-hidden="true" className="hidden h-8 w-px bg-border sm:block" />
                <Identificacao conta={conta} />
              </div>
            </div>
          </header>
          <main className="flex-1 px-4 py-6 sm:px-8">
            <Outlet />
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
