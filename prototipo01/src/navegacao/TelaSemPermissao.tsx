import { ShieldAlertIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { INICIO_DO_PERFIL } from './perfis'

/** Endereço de uma tela de outro Perfil (US 8). */
export function TelaSemPermissao() {
  const { conta } = useSessaoAutenticada()
  return (
    <section aria-labelledby="titulo-sem-permissao" className="mx-auto max-w-xl space-y-4 py-8 text-center">
      <ShieldAlertIcon aria-hidden="true" className="mx-auto size-12 text-destructive" />
      <h1 id="titulo-sem-permissao" className="text-2xl font-bold">
        Sem permissão
      </h1>
      <p>
        Esta tela não está disponível para o seu Perfil ({conta.perfilRotulo}). Se precisar dela, entre com uma
        Conta de outro Perfil.
      </p>
      <Button asChild>
        <Link to={INICIO_DO_PERFIL[conta.perfil]}>Voltar ao Início</Link>
      </Button>
    </section>
  )
}
