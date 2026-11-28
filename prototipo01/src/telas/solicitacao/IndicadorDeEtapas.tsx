import { CheckIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Etapa {
  numero: number
  titulo: string
  concluida: boolean
}

/**
 * Stepper das 6 etapas (US 40): a etapa atual tem `aria-current="step"`; a concluída tem ✓ e o
 * texto "concluída" (não depende só da cor, US 150).
 */
export function IndicadorDeEtapas({ etapas, atual }: { etapas: Etapa[]; atual: number }) {
  return (
    <ol
      aria-label="Etapas da solicitação"
      className="grid grid-cols-2 gap-2 rounded-2xl bg-accent p-2 sm:grid-cols-3 sm:p-3 xl:grid-cols-6"
    >
        {etapas.map((etapa) => {
          const ehAtual = etapa.numero === atual
          return (
            <li key={etapa.numero}>
              <div
                aria-current={ehAtual ? 'step' : undefined}
                className={cn(
                  'flex h-full items-center gap-2 rounded-xl px-2 py-2 text-sm sm:flex-col sm:text-center',
                  ehAtual ? 'bg-primary-strong text-primary-strong-foreground' : 'text-accent-foreground',
                )}
              >
                <span
                  className={cn(
                    'relative flex size-7 shrink-0 items-center justify-center rounded-full border-2 font-semibold',
                    ehAtual ? 'border-primary-strong-foreground bg-primary-strong-foreground text-primary-strong' : 'border-current bg-background',
                  )}
                >
                  {etapa.numero}
                  {etapa.concluida && (
                    <CheckIcon
                      aria-hidden="true"
                      className="absolute -right-1.5 -bottom-1 size-4 rounded-full bg-success p-0.5 text-success-foreground"
                    />
                  )}
                </span>
                <span className="leading-tight font-medium">
                  {etapa.titulo}
                  {etapa.concluida && <span className="sr-only"> (concluída)</span>}
                  {ehAtual && <span className="sr-only"> (etapa atual)</span>}
                </span>
              </div>
            </li>
          )
        })}
    </ol>
  )
}
