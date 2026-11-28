import { cn } from '@/lib/utils'

/** Fita de Möbius com o nome do sistema. A imagem é decorativa: o nome vem em texto ao lado. */
export function Logo({ nome, slogan, className }: { nome: string; slogan?: string; className?: string }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <img src="./logo.svg" alt="" className="h-8 w-auto shrink-0" />
      <div className="min-w-0 leading-tight">
        <p className="text-base font-bold">{nome}</p>
        {slogan && <p className="text-xs opacity-90">{slogan}</p>}
      </div>
    </div>
  )
}
