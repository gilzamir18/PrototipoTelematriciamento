import { UsersIcon } from 'lucide-react'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'

/**
 * Tela inicial do Profissional de Referência e do Matriciador: "Gestão do matriciamento – <CAPS>"
 * (pág. 18, US 72). As abas com contadores chegam com a Análise.
 */
export function TelaInicioEquipe() {
  const { sessao } = useSessaoAutenticada()
  const resultado = useServico().equipe.minhaEquipe(sessao)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const { caps, equipe, regiao } = resultado.dados

  return (
    <section aria-labelledby="titulo-inicio" className="space-y-3 rounded-2xl bg-conteudo-topo p-6 sm:p-8">
      <h1 id="titulo-inicio" className="flex items-center gap-3 text-2xl font-bold text-primary sm:text-3xl">
        <UsersIcon aria-hidden="true" className="size-8 shrink-0" />
        Gestão do matriciamento – {caps.nome}
      </h1>
      <dl className="flex flex-wrap gap-x-6 gap-y-1 pt-2 text-sm">
        <div className="flex gap-1">
          <dt className="font-semibold">Equipe:</dt>
          <dd>{equipe?.nome ?? 'Este CAPS ainda não tem Equipe de matriciamento.'}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-semibold">Tipo:</dt>
          <dd>{caps.tipo}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-semibold">Região:</dt>
          <dd>{regiao.nome}</dd>
        </div>
      </dl>
    </section>
  )
}
