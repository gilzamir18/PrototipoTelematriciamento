import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useServico } from '@/contexto-servico'
import { BarraLateral } from './BarraLateral'
import { FaixaPrototipo } from './FaixaPrototipo'
import type { Lado } from './lado'
import { Logo } from './Logo'
import { Sino } from './Sino'

interface Props {
  /** Lado de cor do tema: "ubs" (azul) ou "equipe" (roxo). */
  lado: Lado
  /** Rota da tela inicial deste lado, usada pelo item "Início" do menu. */
  inicio: string
}

/** Layout comum: barra lateral, faixa "Protótipo", cabeçalho com nome, logo e sino. */
export function Layout({ lado, inicio }: Props) {
  const resultado = useServico().sistema.identificar()
  if (!resultado.ok) throw new Error(resultado.erro.mensagem)
  const { nome, slogan, aviso } = resultado.dados

  // No <html>, para que o tema alcance também menus e diálogos renderizados em portal.
  useEffect(() => {
    document.documentElement.dataset.lado = lado
  }, [lado])

  return (
    <TooltipProvider>
      <SidebarProvider>
        <BarraLateral nome={nome} slogan={slogan} inicio={inicio} />
        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-20 border-b bg-background">
            <FaixaPrototipo aviso={aviso} />
            <div className="flex h-14 items-center gap-2 px-3 sm:px-6">
              <SidebarTrigger className="md:hidden" />
              <Logo nome={nome} className="text-foreground md:hidden" />
              <div className="ml-auto flex items-center gap-2">
                <Sino />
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
