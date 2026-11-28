import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import type { ContaAtual } from '@/servico'

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/)
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase()
}

/**
 * Identificação da Conta no topo (US 13): nome, categoria profissional e Unidade de Saúde
 * (ou o Perfil, para quem não tem Unidade). Em telas estreitas o texto fica só para leitores de tela.
 */
export function Identificacao({ conta }: { conta: ContaAtual }) {
  const vinculo = conta.unidade?.nome ?? conta.perfilRotulo
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar size="lg" aria-hidden="true">
        <AvatarFallback className="bg-primary font-semibold text-primary-foreground">{iniciais(conta.nome)}</AvatarFallback>
      </Avatar>
      <p className="sr-only min-w-0 leading-tight sm:not-sr-only">
        <span className="block truncate text-sm font-bold">{conta.nome}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {conta.categoriaProfissional} · {vinculo}
        </span>
      </p>
    </div>
  )
}
