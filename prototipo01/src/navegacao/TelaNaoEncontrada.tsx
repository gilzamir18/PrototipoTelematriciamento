import { CompassIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function TelaNaoEncontrada() {
  return (
    <section aria-labelledby="titulo-nao-encontrada" className="mx-auto max-w-xl space-y-4 py-8 text-center">
      <CompassIcon aria-hidden="true" className="mx-auto size-12 text-muted-foreground" />
      <h1 id="titulo-nao-encontrada" className="text-2xl font-bold">
        Página não encontrada
      </h1>
      <p>O endereço aberto não corresponde a nenhuma tela do protótipo.</p>
      <Button asChild>
        <Link to="/">Voltar ao Início</Link>
      </Button>
    </section>
  )
}
