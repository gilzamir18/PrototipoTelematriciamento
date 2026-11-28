import { FlaskConicalIcon } from 'lucide-react'

/** Faixa fixa em todas as telas (US 9, RN16). O botão de restaurar os dados chega no ticket #4. */
export function FaixaPrototipo({ aviso }: { aviso: string }) {
  return (
    <div className="flex items-center justify-center gap-2 bg-warning-soft px-4 py-1.5 text-center text-sm font-semibold text-warning-soft-foreground">
      <FlaskConicalIcon aria-hidden="true" className="size-4 shrink-0" />
      <p>{aviso}</p>
    </div>
  )
}
