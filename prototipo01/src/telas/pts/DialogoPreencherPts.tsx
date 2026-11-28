import { CheckIcon, ClipboardPlusIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

/**
 * Modal exibido logo após encerrar um Caso na Reunião quando se optou por "Construir PTS = Sim"
 * (pág. 29; US 130): oferece "Preencher PTS agora" ou "Preencher depois".
 */
export function DialogoPreencherPts({
  aoPreencherAgora,
  aoPreencherDepois,
}: {
  aoPreencherAgora: () => void
  aoPreencherDepois: () => void
}) {
  const [aberto, setAberto] = useState(true)
  const preencherAgora = useRef(false)

  return (
    <AlertDialog open={aberto} onOpenChange={setAberto}>
      <AlertDialogContent
        data-lado="equipe"
        onCloseAutoFocus={(evento) => {
          evento.preventDefault()
          if (preencherAgora.current) aoPreencherAgora()
          else aoPreencherDepois()
        }}
      >
        <AlertDialogHeader className="items-center text-center">
          <span
            aria-hidden="true"
            className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-soft text-success-soft-foreground"
          >
            <CheckIcon className="size-8" />
          </span>
          <AlertDialogTitle className="text-xl font-bold text-primary">Caso encerrado na Reunião</AlertDialogTitle>
          <AlertDialogDescription className="text-base text-foreground">
            O registro do encontro e os encaminhamentos foram salvos com sucesso.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex items-start gap-3 rounded-xl bg-accent p-4 text-accent-foreground">
          <ClipboardPlusIcon aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
          <div className="min-w-0 space-y-1">
            <p className="font-bold">Deseja preencher agora o Projeto Terapêutico Singular (PTS)?</p>
            <p className="text-sm text-foreground">Você optou por construir o PTS para este caso.</p>
          </div>
        </div>

        <AlertDialogFooter className="sm:justify-center">
          <AlertDialogCancel>Preencher depois</AlertDialogCancel>
          <Button
            type="button"
            onClick={() => {
              preencherAgora.current = true
              setAberto(false)
            }}
          >
            <CheckIcon aria-hidden="true" />
            Preencher PTS agora
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
