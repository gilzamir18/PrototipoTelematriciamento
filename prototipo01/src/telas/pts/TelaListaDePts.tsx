import { ArrowRightIcon, ClipboardCheckIcon, ClipboardPlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { CasoAguardandoPts, ItemDaListaDePts } from '@/servico/pts/area'
import { EtiquetaDoEstado } from '@/telas/caso/EtiquetaDoEstado'
import { formatarInstante } from '@/telas/solicitacao/formato'

/**
 * Menu "PTS" (US 133, US 23): lista os Projetos Terapêuticos Singulares dos Casos visíveis para a
 * Conta (UBS do Caso, Equipe do Caso ou Coordenador da RAPS, este só para leitura) e destaca os
 * Casos em acompanhamento que optaram por construir o PTS na Reunião e ainda aguardam preenchimento.
 */
export function TelaListaDePts() {
  const { sessao, conta } = useSessaoAutenticada()
  const resultado = useServico().pts.listar(sessao)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const { itens, pendentes } = resultado.dados
  const ehCoordenador = conta.perfil === 'COORDENADOR_RAPS'

  return (
    <div className="space-y-4">
      <header className="space-y-2 rounded-2xl bg-conteudo-topo p-4 sm:p-6">
        <h1 className="flex items-center gap-3 text-2xl font-bold text-primary sm:text-3xl">
          <ClipboardCheckIcon aria-hidden="true" className="size-8 shrink-0" />
          Projeto Terapêutico Singular (PTS)
        </h1>
        <p className="text-muted-foreground">
          {ehCoordenador
            ? 'Projetos Terapêuticos Singulares de todas as Regiões, só para consulta.'
            : 'Planos de cuidado compartilhado dos Casos visíveis para a sua Conta.'}
        </p>
      </header>

      {!ehCoordenador && pendentes.length > 0 && <SecaoPendentes pendentes={pendentes} />}

      <section aria-labelledby="titulo-lista-pts" className="space-y-3">
        <h2 id="titulo-lista-pts" className="text-xl font-bold">
          {itens.length} {itens.length === 1 ? 'PTS registrado' : 'PTS registrados'}
        </h2>
        {itens.length === 0 ? (
          <p className="rounded-xl border bg-card p-4">Nenhum PTS registrado para os Casos visíveis para a sua Conta.</p>
        ) : (
          <TabelaDePts itens={itens} mostrarRegiao={ehCoordenador} />
        )}
      </section>
    </div>
  )
}

function SecaoPendentes({ pendentes }: { pendentes: CasoAguardandoPts[] }) {
  return (
    <section aria-labelledby="titulo-pts-pendentes" className="space-y-3 rounded-xl border bg-card p-4">
      <h2 id="titulo-pts-pendentes" className="flex items-center gap-2 text-lg font-bold text-primary">
        <ClipboardPlusIcon aria-hidden="true" className="size-5 shrink-0" />
        PTS aguardando preenchimento ({pendentes.length})
      </h2>
      <ul className="divide-y rounded-lg border">
        {pendentes.map((item) => (
          <li key={item.casoId} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="min-w-0 space-y-0.5 text-sm">
              <p className="font-semibold">
                Caso {item.usuarioSus} · {item.protocolo ?? '—'}
              </p>
              <p className="text-muted-foreground">
                {item.ubs}
                {item.equipe ? ` · ${item.equipe}` : ''}
              </p>
            </div>
            <Button asChild size="sm">
              <Link to={`/pts/${item.casoId}`}>
                Construir PTS
                <span className="sr-only"> do Caso {item.protocolo ?? item.usuarioSus}</span>
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function TabelaDePts({ itens, mostrarRegiao }: { itens: ItemDaListaDePts[]; mostrarRegiao: boolean }) {
  return (
    <div role="region" aria-label="Tabela dos PTS" tabIndex={0} className="relative overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[56rem] text-left text-sm">
        <thead className="bg-muted">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Protocolo
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Usuário(a)
            </th>
            {mostrarRegiao && (
              <th scope="col" className="px-3 py-2 font-semibold">
                Região
              </th>
            )}
            <th scope="col" className="px-3 py-2 font-semibold">
              UBS
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Serviço matriciador
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Estado do Caso
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Situação do PTS
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Última alteração
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              <span className="sr-only">Ação</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {itens.map((item) => {
            const identificacao = item.protocolo ?? item.usuarioSus
            return (
              <tr key={item.casoId} className="align-top">
                <td className="px-3 py-2 whitespace-nowrap">{item.protocolo ?? '—'}</td>
                <td className="px-3 py-2 whitespace-nowrap">{item.usuarioSus}</td>
                {mostrarRegiao && <td className="px-3 py-2 whitespace-nowrap">{item.regiao}</td>}
                <td className="px-3 py-2">{item.ubs}</td>
                <td className="px-3 py-2">{item.equipe ?? '—'}</td>
                <td className="px-3 py-2">
                  <EtiquetaDoEstado
                    estado={item.estadoDoCaso}
                    motivoDaConclusao={item.motivoDaConclusao}
                    rotulo={item.rotuloDoEstadoDoCaso}
                  />
                </td>
                <td className="px-3 py-2">
                  <Badge
                    className={`h-auto text-sm whitespace-normal ${
                      item.situacao === 'DEFINITIVO'
                        ? 'bg-success-soft text-success-soft-foreground'
                        : 'bg-warning-soft text-warning-soft-foreground'
                    }`}
                  >
                    {item.rotuloDaSituacao}
                  </Badge>
                </td>
                <td className="px-3 py-2">
                  <span className="block">{item.ultimaAlteracao.por}</span>
                  <span className="text-muted-foreground">{formatarInstante(item.ultimaAlteracao.em)}</span>
                </td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <Link
                    to={`/pts/${item.casoId}`}
                    className="font-medium text-primary underline underline-offset-4 hover:no-underline"
                  >
                    {item.editavel ? 'Editar PTS' : 'Ler PTS'}
                    <span className="sr-only"> do Caso {identificacao}</span>
                  </Link>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
