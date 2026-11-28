import { ArrowRightIcon, ClipboardListIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'

/**
 * O Registro do encontro na tela do Caso da UBS: aparece quando a discussão do Caso foi aberta na
 * Reunião, com o link para preenchê-lo (se a Conta participa e o Caso está em discussão) ou lê-lo.
 */
export function RegistroNoCaso({ casoId }: { casoId: string }) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const resultado = servico.registro.registroDoCaso(sessao, casoId)
  if (!resultado.ok || !resultado.dados) return null
  const registro = resultado.dados
  return (
    <section aria-labelledby="titulo-registro-no-caso" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
      <div className="min-w-0 space-y-1">
        <h2 id="titulo-registro-no-caso" className="flex items-center gap-2 text-lg font-bold">
          <ClipboardListIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
          Registro do encontro
        </h2>
        <p>
          {registro.situacaoDoCaso === 'EM_DISCUSSAO'
            ? 'O Caso está em discussão na Reunião de matriciamento.'
            : 'O Caso foi encerrado na Reunião: o Registro é só para leitura.'}
        </p>
      </div>
      <Button asChild variant={registro.editavel ? 'default' : 'outline'}>
        <Link to={`/solicitacoes/${casoId}/registro`}>
          {registro.editavel ? 'Preencher o Registro do encontro' : 'Ler o Registro do encontro'}
          <ArrowRightIcon aria-hidden="true" />
        </Link>
      </Button>
    </section>
  )
}
