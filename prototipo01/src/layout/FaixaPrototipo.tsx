import { FlaskConicalIcon, RotateCcwIcon } from 'lucide-react'
import { useNavigate } from 'react-router'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessao } from '@/contexto-sessao'

const AVISO_DADOS_RESTAURADOS = 'Os dados de demonstração foram restaurados. Entre novamente.'

/**
 * Faixa fixa em todas as telas (US 9, RN16), com o botão que restaura os dados de demonstração
 * depois de uma confirmação (US 10).
 */
export function FaixaPrototipo({ aviso }: { aviso: string }) {
  const servico = useServico()
  const { esquecer } = useSessao()
  const navegar = useNavigate()

  function restaurar() {
    servico.sistema.restaurarDadosDeDemonstracao()
    esquecer(AVISO_DADOS_RESTAURADOS)
    navegar('/entrar', { replace: true })
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-warning-soft px-4 py-1.5 text-center text-sm font-semibold text-warning-soft-foreground">
      <p className="flex items-center gap-2">
        <FlaskConicalIcon aria-hidden="true" className="size-4 shrink-0" />
        {aviso}
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" size="xs" className="border-current bg-transparent text-warning-soft-foreground">
            <RotateCcwIcon aria-hidden="true" />
            Restaurar dados de demonstração
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restaurar os dados de demonstração?</AlertDialogTitle>
            <AlertDialogDescription>
              Tudo o que foi feito neste navegador será apagado e o protótipo voltará ao ponto de partida. Depois,
              será preciso entrar novamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={restaurar}>Restaurar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
