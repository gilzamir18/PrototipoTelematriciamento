import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'

/** Tela inicial do Profissional da UBS (pág. 10). Os atalhos e "Minhas Solicitações" chegam com a Solicitação. */
export function TelaInicioUbs() {
  const { sessao } = useSessaoAutenticada()
  const resultado = useServico().organizacao.minhaUbs(sessao)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const { ubs, esf, regiao } = resultado.dados

  return (
    <section aria-labelledby="titulo-inicio" className="space-y-3 rounded-2xl bg-conteudo-topo p-6 sm:p-8">
      <h1 id="titulo-inicio" className="text-2xl font-bold text-primary sm:text-3xl">
        Olá, Equipe da UBS!
      </h1>
      <p className="text-lg font-semibold">Bem-vinda ao Telematriciamento.</p>
      <p className="text-muted-foreground">
        Aqui você encontra apoio técnico-pedagógico e assistencial para compartilhar saberes, construir soluções e
        fortalecer o cuidado em rede.
      </p>
      <dl className="flex flex-wrap gap-x-6 gap-y-1 pt-2 text-sm">
        <div className="flex gap-1">
          <dt className="font-semibold">Unidade de Saúde:</dt>
          <dd>{ubs.nome}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-semibold">Equipe solicitante:</dt>
          <dd>{esf.nome}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-semibold">Região:</dt>
          <dd>{regiao.nome}</dd>
        </div>
      </dl>
    </section>
  )
}
