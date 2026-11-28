import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { contadorDeCaracteres } from './formato'

/** `*` vermelho dos mockups; o leitor de tela ouve "obrigatório" pelo `aria-required` do campo. */
export function Obrigatorio() {
  return (
    <span aria-hidden="true" className="text-destructive">
      {' *'}
    </span>
  )
}

/** Mensagem do campo inválido ou faltando, ligada ao campo por `aria-describedby`. */
export function ErroDoCampo({ id, mensagem }: { id: string; mensagem?: string }) {
  if (!mensagem) return null
  return (
    <p id={id} className="text-sm font-medium text-destructive">
      {mensagem}
    </p>
  )
}

/** Junta os ids de `aria-describedby`, ignorando os ausentes. */
export function descritoPor(...ids: (string | false | undefined)[]): string | undefined {
  const presentes = ids.filter(Boolean)
  return presentes.length > 0 ? presentes.join(' ') : undefined
}

/**
 * Texto longo com contador "0/1.000 caracteres" (US 48). O `maxLength` impede passar do limite;
 * o serviço também recusa.
 */
export function TextoComContador({
  id,
  rotulo,
  ajuda,
  valor,
  limite,
  erro,
  obrigatorio,
  semAsterisco,
  placeholder = 'Descreva aqui...',
  aoMudar,
}: {
  id: string
  rotulo: string
  ajuda?: ReactNode
  valor: string
  limite: number
  erro?: string
  obrigatorio?: boolean
  /** Campo de um grupo com `*` (ex.: "Problema apresentado no atendimento"): o `*` fica só no grupo. */
  semAsterisco?: boolean
  placeholder?: string
  aoMudar: (valor: string) => void
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-base font-semibold">
        <span>
          {rotulo}
          {obrigatorio && !semAsterisco && <Obrigatorio />}
        </span>
      </Label>
      {ajuda && (
        <p id={`${id}-ajuda`} className="text-sm text-muted-foreground">
          {ajuda}
        </p>
      )}
      <Textarea
        id={id}
        value={valor}
        maxLength={limite}
        placeholder={placeholder}
        className="min-h-24 bg-background"
        aria-required={obrigatorio || undefined}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descritoPor(ajuda !== undefined && `${id}-ajuda`, `${id}-contador`, erro && `${id}-erro`)}
        onChange={(evento) => aoMudar(evento.target.value)}
      />
      <div className="flex flex-wrap justify-between gap-2">
        <ErroDoCampo id={`${id}-erro`} mensagem={erro} />
        <p id={`${id}-contador`} className="ml-auto text-sm text-muted-foreground">
          {contadorDeCaracteres(valor.length, limite)}
        </p>
      </div>
    </div>
  )
}

/** Cartão dos mockups das etapas 2 a 6: ícone, título com `*` e descrição, e o texto com contador. */
export function CartaoDeTexto({
  icone: Icone,
  className,
  ...texto
}: Parameters<typeof TextoComContador>[0] & { icone: LucideIcon; className?: string }) {
  return (
    <div className={cn('flex min-w-0 gap-3 rounded-xl border p-4', className)}>
      <Icone aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <TextoComContador {...texto} />
      </div>
    </div>
  )
}
