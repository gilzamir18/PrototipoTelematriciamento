import { KeyRoundIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { useServico } from '@/contexto-servico'
import type { ContaDeDemonstracao } from '@/servico'

function BotaoDaConta({ conta, onEntrar }: { conta: ContaDeDemonstracao; onEntrar: () => void }) {
  const vinculo = conta.unidade ?? conta.categoriaProfissional
  return (
    <li>
      <Button
        variant="outline"
        className="h-auto w-full justify-between gap-3 px-3 py-2 text-left whitespace-normal"
        onClick={onEntrar}
      >
        <span className="min-w-0">
          <span className="block font-semibold">{conta.perfilRotulo}</span>
          <span className="block text-muted-foreground">
            {conta.nome} · {vinculo}
          </span>
        </span>
        {!conta.ativa && <Badge variant="outline">Inativada</Badge>}
      </Button>
    </li>
  )
}

/** Entrar com um clique em cada Perfil (US 2). As Contas passam pelo mesmo login do formulário. */
export function PainelContasDeDemonstracao({ onEntrar }: { onEntrar: (email: string, senha: string) => void }) {
  const resultado = useServico().autenticacao.contasDeDemonstracao()
  if (!resultado.ok) return null
  const { senha, contas } = resultado.dados
  const destaque = contas.filter((conta) => conta.destaque)
  const outras = contas.filter((conta) => !conta.destaque)

  return (
    <Card aria-labelledby="titulo-contas-demo">
      <CardHeader>
        <h2 id="titulo-contas-demo" className="flex items-center gap-2 text-xl font-bold">
          <KeyRoundIcon aria-hidden="true" className="size-5 text-primary" />
          Contas de demonstração
        </h2>
        <CardDescription>
          Entre com um clique em qualquer Perfil. Todas as Contas usam a senha <strong>{senha}</strong>.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="grid gap-2 sm:grid-cols-2">
          {destaque.map((conta) => (
            <BotaoDaConta key={conta.email} conta={conta} onEntrar={() => onEntrar(conta.email, senha)} />
          ))}
        </ul>
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer font-semibold">Outras Contas ({outras.length})</summary>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {outras.map((conta) => (
              <BotaoDaConta key={conta.email} conta={conta} onEntrar={() => onEntrar(conta.email, senha)} />
            ))}
          </ul>
        </details>
      </CardContent>
    </Card>
  )
}
