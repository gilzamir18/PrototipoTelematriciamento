import { ArrowRightIcon, FilePenLineIcon, PlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { formatarData, formatarInstante } from './formato'
import { TabelaDeCasos } from './TabelaDeCasos'

/**
 * "Solicitações" do Profissional da UBS (US 53, 54, 65): "Acompanhar Casos", com os Casos enviados
 * de todas as eSF da UBS, o estado em linguagem simples e a próxima ação (abrem só para leitura), e os
 * rascunhos da UBS.
 */
export function TelaSolicitacoes() {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const resultado = servico.caso.solicitacoesDaUbs(sessao)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const casos = servico.caso.casosDaUbs(sessao)
  if (!casos.ok) return <ErroDoServico erro={casos.erro} />
  const rascunhos = resultado.dados.filter((solicitacao) => solicitacao.estado === 'RASCUNHO')
  const enviados = casos.dados.filter((caso) => caso.estado !== 'RASCUNHO')

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-primary sm:text-3xl">Solicitações</h1>
          <p className="text-muted-foreground">Solicitações de apoio matricial da sua UBS.</p>
        </div>
        <Button asChild size="lg">
          <Link to="/solicitacoes/nova">
            <PlusIcon aria-hidden="true" />
            Nova solicitação
          </Link>
        </Button>
      </header>

      <section aria-labelledby="titulo-acompanhar" className="space-y-3">
        <div>
          <h2 id="titulo-acompanhar" className="text-xl font-bold">
            Acompanhar Casos
          </h2>
          <p className="text-sm text-muted-foreground">
            Solicitações enviadas pela UBS, de todas as eSF, com o estado e a próxima ação. Abra um Caso para ler a
            Solicitação.
          </p>
        </div>
        {enviados.length === 0 ? (
          <p className="rounded-xl border bg-card p-4">Nenhuma Solicitação enviada.</p>
        ) : (
          <TabelaDeCasos casos={enviados} rotulo="Tabela dos Casos enviados" detalhada />
        )}
      </section>

      <section aria-labelledby="titulo-rascunhos" className="space-y-3">
        <div>
          <h2 id="titulo-rascunhos" className="text-xl font-bold">
            Rascunhos da UBS
          </h2>
          <p className="text-sm text-muted-foreground">
            Qualquer Profissional da UBS pode continuar um rascunho, mesmo que seja de outra eSF.
          </p>
        </div>
        {rascunhos.length === 0 ? (
          <p className="rounded-xl border bg-card p-4">Nenhum rascunho. Comece uma Nova solicitação.</p>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {rascunhos.map((rascunho) => {
              const titulo = rascunho.usuarioSus ?? 'Usuário(a) não informado'
              return (
                <li key={rascunho.casoId} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="flex min-w-0 items-center gap-2 font-semibold">
                      <FilePenLineIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
                      {titulo}
                    </h3>
                    <Badge variant="secondary">{rascunho.rotuloDoEstado}</Badge>
                  </div>
                  <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                    <dt className="font-medium">Data da solicitação</dt>
                    <dd>{formatarData(rascunho.dataDaSolicitacao)}</dd>
                    <dt className="font-medium">Equipe solicitante</dt>
                    <dd>{rascunho.esf ?? '—'}</dd>
                    <dt className="font-medium">Última alteração</dt>
                    <dd>
                      {formatarInstante(rascunho.alteradoEm)} por {rascunho.alteradoPor}
                    </dd>
                  </dl>
                  <Button asChild variant="outline" className="self-start">
                    <Link to={`/solicitacoes/${rascunho.casoId}`}>
                      Continuar<span className="sr-only"> o rascunho de {titulo}</span>
                      <ArrowRightIcon aria-hidden="true" />
                    </Link>
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

    </div>
  )
}
