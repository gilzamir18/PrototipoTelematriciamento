import { ArrowLeftIcon, ArrowRightIcon, EyeIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { ListaDeAnexos } from '@/telas/anexo/ListaDeAnexos'
import { AbasDaSolicitacao } from '@/telas/caso/AbasDaSolicitacao'
import { CabecalhoDoCaso, TituloDoCaso } from '@/telas/caso/CabecalhoDoCaso'
import { ConclusaoDoCaso } from '@/telas/caso/ConclusaoDoCaso'
import { EncaminhamentosPactuados } from '@/telas/caso/EncaminhamentosPactuados'
import { EtiquetaDoEstado } from '@/telas/caso/EtiquetaDoEstado'
import { AgendamentoNoCaso } from '@/telas/reuniao/AgendamentoNoCaso'
import { CartaoPtsNoCaso } from '@/telas/pts/CartaoPtsNoCaso'
import { RegistroNoCaso } from '@/telas/registro/RegistroNoCaso'
import { OrientacoesDaDevolucao } from '@/telas/caso/OrientacoesDaDevolucao'
import { PedidosDeInformacoes } from '@/telas/caso/PedidosDeInformacoes'
import { VinculosDoCaso } from '@/telas/caso/VinculosDoCaso'
import { formatarInstante } from './formato'
import { RespostaAoPedido } from './RespostaAoPedido'

/**
 * O Caso visto pela UBS (US 65, 66, 67, 68): o estado em linguagem simples, a próxima ação, as
 * orientações da Equipe quando ela fez a Devolução, os pedidos de informações da Equipe com o campo
 * de resposta e a Solicitação nas abas da tela da Equipe (pág. 18), só para leitura. Um rascunho
 * abre no assistente.
 */
export function TelaCasoDaUbs() {
  const { id = '' } = useParams()
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aviso, setAviso] = useState('')
  const pedidos = useRef<HTMLElement>(null)
  const resultado = servico.caso.abrirCasoDaUbs(sessao, id)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const caso = resultado.dados
  if (caso.estado === 'RASCUNHO') return <Navigate to={`/solicitacoes/${caso.casoId}`} replace />
  const anexos = servico.anexo.anexosDoCaso(sessao, caso.casoId)
  if (!anexos.ok) return <ErroDoServico erro={anexos.erro} />

  return (
    <section aria-labelledby="titulo-caso" className="space-y-4">
      <TituloDoCaso caso={caso} id="titulo-caso" />
      <CabecalhoDoCaso caso={caso} />

      <section aria-labelledby="titulo-situacao" className="space-y-3 rounded-xl border bg-card p-4">
        <h2 id="titulo-situacao" className="sr-only">
          Situação do Caso
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-sm font-semibold">Estado</dt>
            <dd>
              <EtiquetaDoEstado estado={caso.estado} motivoDaConclusao={caso.motivoDaConclusao} rotulo={caso.rotuloDoEstado} />
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold">Próxima ação</dt>
            <dd>{caso.proximaAcao ?? 'Nenhuma: o Caso foi concluído.'}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold">Serviço matriciador</dt>
            <dd>{caso.equipe?.nome ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold">Enviada em</dt>
            <dd>{caso.enviadoEm ? formatarInstante(caso.enviadoEm) : '—'}</dd>
          </div>
        </dl>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <EyeIcon aria-hidden="true" className="size-4 shrink-0" />
          Solicitação enviada: só para leitura.
        </p>
      </section>

      {caso.conclusao && <ConclusaoDoCaso conclusao={caso.conclusao} />}

      <AgendamentoNoCaso casoId={caso.casoId} />

      <EncaminhamentosPactuados casoId={caso.casoId} />

      <RegistroNoCaso casoId={caso.casoId} />

      <CartaoPtsNoCaso casoId={caso.casoId} />

      <VinculosDoCaso casoId={caso.casoId} perfil="UBS" />

      {caso.devolucao && <OrientacoesDaDevolucao devolucao={caso.devolucao} />}

      <PedidosDeInformacoes
        ref={pedidos}
        pedidos={caso.pedidosDeInformacoes}
        aviso={aviso}
        semResposta={
          caso.estado === 'AGUARDANDO_INFORMACOES' && (
            <RespostaAoPedido
              casoId={caso.casoId}
              aoResponder={(rotulo) => {
                setAviso(`Resposta enviada à Equipe. O Caso agora está "${rotulo}".`)
                requestAnimationFrame(() => pedidos.current?.focus())
              }}
            />
          )
        }
      />

      <AbasDaSolicitacao
        caso={caso}
        anexos={{
          quantidade: anexos.dados.length,
          conteudo: <ListaDeAnexos anexos={anexos.dados} mostrarCategoria />,
        }}
      />

      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline" size="lg">
          <Link to="/solicitacoes">
            <ArrowLeftIcon aria-hidden="true" />
            Voltar para Solicitações
          </Link>
        </Button>
        <Button asChild variant="ghost" size="lg">
          <Link to={`/solicitacoes/${caso.casoId}/resumo`}>
            Ver a Solicitação numa página só
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  )
}
