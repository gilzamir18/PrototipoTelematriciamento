import { ArrowLeftIcon, ClipboardPlusIcon, ConstructionIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Identificacao } from '@/servico/caso/area'
import { EtapaIdentificacao } from './EtapaIdentificacao'
import { formatarInstante } from './formato'
import { IndicadorDeEtapas } from './IndicadorDeEtapas'

/** Caminho `solicitacoes/nova` (Solicitação ainda sem Caso) ou `solicitacoes/:id`. */
export const NOVA = 'nova'

/**
 * "Nova solicitação de apoio matricial (pré-matriciamento)" (págs. 11–16; US 40): assistente de 6
 * etapas. A etapa vem de `?etapa=N`. Só a etapa 1 existe por enquanto.
 */
export function TelaSolicitacao() {
  const { id = NOVA } = useParams()
  const [busca] = useSearchParams()
  const navegar = useNavigate()
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  // O Caso criado nesta tela continua com o mesmo formulário (e o aviso "Rascunho salvo") ao trocar a URL.
  const [criadoAqui, setCriadoAqui] = useState<string | null>(null)

  const opcoes = servico.caso.opcoesDaSolicitacao(sessao)
  if (!opcoes.ok) return <ErroDoServico erro={opcoes.erro} />
  const aberta = id === NOVA ? null : servico.caso.abrirSolicitacao(sessao, id)
  if (aberta && !aberta.ok) return <ErroDoServico erro={aberta.erro} />
  const solicitacao = aberta?.dados ?? null

  const etapas =
    solicitacao?.etapas ?? opcoes.dados.etapas.map((titulo, posicao) => ({ numero: posicao + 1, titulo, concluida: false }))
  const pedida = Number(busca.get('etapa') ?? 1)
  const etapa = solicitacao && pedida >= 1 && pedida <= etapas.length ? pedida : 1

  const inicial: Identificacao = solicitacao?.identificacao ?? {
    esfId: opcoes.dados.sugestao.esfId,
    dataDaSolicitacao: opcoes.dados.sugestao.dataDaSolicitacao,
    usuarioSusId: null,
    equipeId: null,
    classificacaoDeRisco: null,
    naturezaDoApoio: [],
    motivo: '',
  }

  function irPara(casoId: string, numero: number) {
    navegar(`/solicitacoes/${casoId}${numero > 1 ? `?etapa=${numero}` : ''}`, { replace: id === NOVA })
  }

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-3">
        <ClipboardPlusIcon aria-hidden="true" className="mt-1 size-9 shrink-0 text-primary" />
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-bold text-primary sm:text-3xl">
            Nova solicitação de apoio matricial (pré-matriciamento)
          </h1>
          <p className="text-muted-foreground">
            Solicite apoio técnico-pedagógico e/ou assistencial para discussão de caso ou outra necessidade da equipe.
          </p>
          {solicitacao && (
            <p className="text-sm text-muted-foreground">
              {solicitacao.rotuloDoEstado} · última alteração em {formatarInstante(solicitacao.alteradoEm)} por{' '}
              {solicitacao.alteradoPor}
            </p>
          )}
        </div>
      </header>

      <IndicadorDeEtapas etapas={etapas} atual={etapa} />

      {etapa === 1 ? (
        <EtapaIdentificacao
          key={id === criadoAqui ? NOVA : id}
          casoId={solicitacao?.casoId ?? null}
          opcoes={opcoes.dados}
          inicial={inicial}
          usuarioInicial={solicitacao?.usuarioSus ?? null}
          aoSalvar={(casoId, irParaAProxima) => {
            if (id === NOVA) setCriadoAqui(casoId)
            if (irParaAProxima || id === NOVA) irPara(casoId, irParaAProxima ? 2 : 1)
          }}
        />
      ) : (
        <EtapaIndisponivel
          numero={etapa}
          titulo={etapas[etapa - 1].titulo}
          total={etapas.length}
          aoVoltar={() => irPara(id, etapa - 1)}
        />
      )}
    </div>
  )
}

/** Etapas 2 a 6: chegam no próximo ticket da Solicitação. */
function EtapaIndisponivel({
  numero,
  titulo,
  total,
  aoVoltar,
}: {
  numero: number
  titulo: string
  total: number
  aoVoltar: () => void
}) {
  return (
    <div className="space-y-6">
      <section aria-labelledby="titulo-etapa" className="overflow-hidden rounded-2xl border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-2 bg-accent px-4 py-3 sm:px-6">
          <h2 id="titulo-etapa" className="text-xl font-bold text-accent-foreground">
            {numero}. {titulo}
          </h2>
          <p className="font-medium text-accent-foreground">
            Etapa {numero} de {total}
          </p>
        </header>
        <p className="flex items-center gap-2 p-4 sm:p-6">
          <ConstructionIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          Esta etapa ainda não está disponível no protótipo. O rascunho está salvo.
        </p>
      </section>
      <Button type="button" variant="outline" size="lg" onClick={aoVoltar}>
        <ArrowLeftIcon aria-hidden="true" />
        Voltar
      </Button>
    </div>
  )
}
