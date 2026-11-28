import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { ClassificacaoDaEquipe } from '@/servico/analise/area'
import { COR_DO_GRAU } from './classificacao'

/** Classificação com nome e cor (US 78): a cor nunca vem sozinha. */
export function Selo({ grau, children, className }: { grau: ClassificacaoDaEquipe; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-semibold', COR_DO_GRAU[grau], className)}>
      {children}
    </span>
  )
}
