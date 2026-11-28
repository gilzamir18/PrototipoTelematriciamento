import { ArrowLeftIcon, EyeIcon } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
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
import { OrientacoesDaDevolucao } from '@/telas/caso/OrientacoesDaDevolucao'
import { PedidosDeInformacoes } from '@/telas/caso/PedidosDeInformacoes'
import { VinculosDoCaso } from '@/telas/caso/VinculosDoCaso'
import { CartaoPtsNoCaso } from '@/telas/pts/CartaoPtsNoCaso'
import { RegistroDoEncontro } from '@/telas/registro/RegistroDoEncontro'
import { formatarInstante } from '@/telas/solicitacao/formato'

/**
 * O Caso visto pelo Coordenador da RAPS (US 23): o cabeçalho e as abas da tela do Caso (pág. 18),
 * só para leitura, sem nenhuma ação de alteração, e as orientações da Equipe se o Caso foi devolvido.
 * Os filtros da lista voltam com o "Voltar".
 */
export function TelaCasoDaConsulta() {
  const { casoId = '' } = useParams()
  const { search } = useLocation()
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const resultado = servico.consulta.abrirCaso(sessao, casoId)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const caso = resultado.dados
  const anexos = servico.anexo.anexosDoCaso(sessao, caso.casoId)
  if (!anexos.ok) return <ErroDoServico erro={anexos.erro} />
  const registro = servico.registro.registroDoCaso(sessao, caso.casoId)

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
            <dt className="text-sm font-semibold">Região</dt>
            <dd>{caso.regiao.nome}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold">Serviço matriciador</dt>
            <dd>{caso.equipe?.nome ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold">Enviada em</dt>
            <dd>{caso.enviadoEm ? formatarInstante(caso.enviadoEm) : 'Ainda não enviada'}</dd>
          </div>
        </dl>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <EyeIcon aria-hidden="true" className="size-4 shrink-0" />
          Consulta da Coordenação da RAPS: só para leitura.
        </p>
      </section>

      {caso.conclusao && <ConclusaoDoCaso conclusao={caso.conclusao} />}

      {caso.devolucao && <OrientacoesDaDevolucao devolucao={caso.devolucao} />}

      <PedidosDeInformacoes pedidos={caso.pedidosDeInformacoes} semResposta={<p className="text-sm">A UBS ainda não respondeu.</p>} />

      <EncaminhamentosPactuados casoId={caso.casoId} />

      {registro.ok && registro.dados && <RegistroDoEncontro casoId={caso.casoId} />}

      <CartaoPtsNoCaso casoId={caso.casoId} />

      <VinculosDoCaso casoId={caso.casoId} perfil="COORDENACAO" />

      <AbasDaSolicitacao
        caso={caso}
        anexos={{
          quantidade: anexos.dados.length,
          conteudo: <ListaDeAnexos anexos={anexos.dados} mostrarCategoria />,
        }}
      />

      <Button asChild variant="outline" size="lg">
        <Link to={{ pathname: '/coordenacao/casos', search }}>
          <ArrowLeftIcon aria-hidden="true" />
          Voltar para Casos
        </Link>
      </Button>
    </section>
  )
}
