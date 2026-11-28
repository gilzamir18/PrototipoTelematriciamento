import { useEffect, useRef, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Resultado } from '@/servico'
import type { AbaDaGestao, CasoDaEquipe } from '@/servico/analise/area'
import { ListaDeAnexos } from '@/telas/anexo/ListaDeAnexos'
import { AbasDaSolicitacao } from '@/telas/caso/AbasDaSolicitacao'
import { CabecalhoDoCaso, TituloDoCaso } from '@/telas/caso/CabecalhoDoCaso'
import { ConclusaoDoCaso } from '@/telas/caso/ConclusaoDoCaso'
import { EncaminhamentosPactuados } from '@/telas/caso/EncaminhamentosPactuados'
import { EtiquetaDoEstado } from '@/telas/caso/EtiquetaDoEstado'
import { AgendamentoNoCaso } from '@/telas/reuniao/AgendamentoNoCaso'
import { CartaoPtsNoCaso } from '@/telas/pts/CartaoPtsNoCaso'
import { OrientacoesDaDevolucao } from '@/telas/caso/OrientacoesDaDevolucao'
import { PedidosDeInformacoes } from '@/telas/caso/PedidosDeInformacoes'
import { VinculosDoCaso } from '@/telas/caso/VinculosDoCaso'
import { formatarInstante } from '@/telas/solicitacao/formato'
import { BlocoDeAcoes } from './BlocoDeAcoes'
import { ClassificarSolicitacao } from './ClassificarSolicitacao'

interface Props {
  casoId: string
  abaAtual: AbaDaGestao
  /** Abrir ou classificar mudou o Caso: a lista e os contadores precisam reler o serviço. */
  aoAlterar: () => void
  mudarAba: (mudancas: { aba: AbaDaGestao }) => void
}

/**
 * O Caso aberto pela Equipe (pág. 18; US 75–82). Abrir é uma operação do serviço: na primeira vez,
 * o Caso ENVIADO passa a EM_ANALISE (US 76), e a lista ao lado muda de aba junto com ele.
 */
export function PainelDoCaso({ casoId, abaAtual, aoAlterar, mudarAba }: Props) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [resultado, setResultado] = useState<Resultado<CasoDaEquipe> | null>(null)
  const [aviso, setAviso] = useState('')
  const painel = useRef<HTMLElement>(null)

  // Abrir o Caso é uma operação do serviço (a primeira abertura muda o estado): uma vez por Caso.
  const abriu = useRef(false)
  useEffect(() => {
    if (abriu.current) return
    abriu.current = true
    const aberto = servico.analise.abrirCaso(sessao, casoId)
    // oxlint-disable-next-line react/set-state-in-effect -- o resultado vem do serviço, um sistema externo à tela
    setResultado(aberto)
    if (!aberto.ok) return
    if (aberto.dados.passouParaAnalise) {
      // oxlint-disable-next-line react/set-state-in-effect -- idem: o aviso anuncia a transição feita pelo serviço
      setAviso(`Caso aberto pela Equipe: agora está ${aberto.dados.rotuloDoEstado}.`)
    }
    if (aberto.dados.aba !== abaAtual) mudarAba({ aba: aberto.dados.aba })
    aoAlterar()
  }, [servico, sessao, casoId, abaAtual, mudarAba, aoAlterar])

  useEffect(() => {
    if (resultado?.ok) painel.current?.focus()
  }, [resultado?.ok])

  if (!resultado) return <Skeleton className="h-96 rounded-2xl" />
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const caso = resultado.dados
  const anexos = servico.anexo.anexosDoCaso(sessao, caso.casoId)

  const atualizar = (novo: CasoDaEquipe) => {
    setResultado({ ok: true, dados: novo })
    aoAlterar()
  }

  /**
   * Depois de uma ação do bloco "Ações": relê o Caso, anuncia o `aviso` e devolve o foco ao Caso (o
   * botão da ação pode ter sumido), e a lista vai para a aba em que ele está agora.
   */
  const reler = (novoAviso?: string) => {
    const relido = servico.analise.abrirCaso(sessao, casoId)
    setResultado(relido)
    setAviso(novoAviso ?? '')
    requestAnimationFrame(() => painel.current?.focus())
    if (relido.ok && relido.dados.aba !== abaAtual) mudarAba({ aba: relido.dados.aba })
    aoAlterar()
  }

  return (
    <section
      ref={painel}
      tabIndex={-1}
      aria-labelledby="titulo-caso"
      className="min-w-0 space-y-4 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <TituloDoCaso caso={caso} id="titulo-caso" nivel="h2" />

      <p
        role="status"
        className={aviso ? 'rounded-lg bg-success-soft px-3 py-2 text-sm text-success-soft-foreground' : 'sr-only'}
      >
        {aviso}
      </p>

      <CabecalhoDoCaso caso={caso} />

      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <EtiquetaDoEstado estado={caso.estado} motivoDaConclusao={caso.motivoDaConclusao} rotulo={caso.rotuloDoEstado} />
        {caso.enviadoEm && <span>Enviada em {formatarInstante(caso.enviadoEm)}</span>}
        {caso.abertoPelaEquipe && (
          <span>
            Aberta pela Equipe em {formatarInstante(caso.abertoPelaEquipe.em)} por {caso.abertoPelaEquipe.por}
          </span>
        )}
      </p>

      {caso.conclusao && <ConclusaoDoCaso conclusao={caso.conclusao} nivel="h3" />}

      <AgendamentoNoCaso casoId={caso.casoId} nivel="h3" />

      <EncaminhamentosPactuados casoId={caso.casoId} nivel="h3" mostrarLinkDaReuniao />

      <CartaoPtsNoCaso casoId={caso.casoId} nivel="h3" />

      <VinculosDoCaso casoId={caso.casoId} perfil="EQUIPE" nivel="h3" />

      <PedidosDeInformacoes
        nivel="h3"
        pedidos={caso.pedidosDeInformacoes}
        semResposta={
          <p className="text-sm">
            <span className="rounded-full bg-warning-soft px-2 py-0.5 font-semibold text-warning-soft-foreground">
              Aguardando a UBS
            </span>{' '}
            A UBS ainda não respondeu.
          </p>
        }
      />

      {caso.devolucao && <OrientacoesDaDevolucao devolucao={caso.devolucao} nivel="h3" />}

      <AbasDaSolicitacao
        caso={caso}
        anexos={
          anexos.ok
            ? { quantidade: anexos.dados.length, conteudo: <ListaDeAnexos anexos={anexos.dados} mostrarCategoria /> }
            : { quantidade: null, conteudo: <ErroDoServico erro={anexos.erro} /> }
        }
      />

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ClassificarSolicitacao caso={caso} aoClassificar={atualizar} />
        <BlocoDeAcoes caso={caso} aoConcluir={reler} />
      </div>
    </section>
  )
}
