import { ConstructionIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

/** Itens que os clientes desenharam, mas que o protótipo não implementa (US 143). */
export function TelaForaDoEscopo({ titulo }: { titulo: string }) {
  return (
    <section aria-labelledby="titulo-fora-do-escopo" className="mx-auto max-w-xl space-y-4 py-8 text-center">
      <ConstructionIcon aria-hidden="true" className="mx-auto size-12 text-muted-foreground" />
      <h1 id="titulo-fora-do-escopo" className="text-2xl font-bold">
        {titulo}
      </h1>
      <p className="font-semibold">Fora do escopo do protótipo.</p>
      <p className="text-muted-foreground">
        Este item faz parte da navegação proposta, mas não foi construído nesta versão de validação.
      </p>
      <Button asChild variant="outline">
        <Link to="/">Voltar ao Início</Link>
      </Button>
    </section>
  )
}
