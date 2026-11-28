import { ClipboardPlusIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Identificacao, OpcoesDaSolicitacao, SolicitacaoAberta } from '@/servico/caso/area'
import { AvisoCasoDeOrigem } from '@/telas/caso/VinculosDoCaso'
import { EtapaAvaliacao } from './EtapaAvaliacao'
import { EtapaContextualizacao } from './EtapaContextualizacao'
import { EtapaFamiliaETerritorio } from './EtapaFamiliaETerritorio'
import { EtapaHistoria } from './EtapaHistoria'
import { EtapaIdentificacao } from './EtapaIdentificacao'
import { EtapaParticipacao } from './EtapaParticipacao'
import { formatarInstante } from './formato'
import { IndicadorDeEtapas } from './IndicadorDeEtapas'
import type { Destino } from './use-etapa'

/** Caminho `solicitacoes/nova` (Solicitação ainda sem Caso) ou `solicitacoes/:id`. */
export const NOVA = 'nova'

/**
 * "Nova solicitação de apoio matricial (pré-matriciamento)" (págs. 11–16; US 40): assistente de 6
 * etapas. A etapa vem de `?etapa=N`; o resumo fica em `solicitacoes/:id/resumo`.
 */
export function TelaSolicitacao() {
  const { id = NOVA } = useParams()
  const [busca] = useSearchParams()
  const { state } = useLocation()
  const navegar = useNavigate()
  const avisoDerivacao =
    state && typeof state === 'object' && 'avisoDerivacao' in state && typeof state.avisoDerivacao === 'string'
      ? state.avisoDerivacao
      : ''
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  // O Caso criado nesta tela continua com o mesmo formulário (e o aviso "Rascunho salvo") ao trocar a URL.
  const [criadoAqui, setCriadoAqui] = useState<string | null>(null)
  // Depois de gravar uma etapa, lê de novo a Solicitação (stepper com ✓ e carimbo de alteração).
  const [, setVersao] = useState(0)
  useFocoAoTrocarDeEtapa(busca.get('etapa'))

  const opcoes = servico.caso.opcoesDaSolicitacao(sessao)
  if (!opcoes.ok) return <ErroDoServico erro={opcoes.erro} />
  const aberta = id === NOVA ? null : servico.caso.abrirSolicitacao(sessao, id)
  if (aberta && !aberta.ok) return <ErroDoServico erro={aberta.erro} />
  const solicitacao = aberta?.dados ?? null
  // Depois do Envio a Solicitação é só para leitura (US 64): abre o resumo, sem o assistente.
  if (solicitacao && solicitacao.estado !== 'RASCUNHO') return <Navigate to={`/solicitacoes/${id}/resumo`} replace />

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

  const propsDasSeguintes = {
    total: etapas.length,
    titulos: etapas.map((e) => e.titulo),
    limites: opcoes.dados.limites,
    aoSalvar: () => setVersao((versao) => versao + 1),
    irPara: (destino: Destino) =>
      destino === 'resumo' ? navegar(`/solicitacoes/${id}/resumo`) : irPara(id, destino),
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

      {avisoDerivacao && (
        <p role="status" className="rounded-lg bg-success-soft px-3 py-2 text-sm text-success-soft-foreground">
          {avisoDerivacao}
        </p>
      )}

      {solicitacao?.casoDeOrigem && <AvisoCasoDeOrigem casoDeOrigem={solicitacao.casoDeOrigem} />}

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
        solicitacao && <EtapaSeguinte key={etapa} numero={etapa} solicitacao={solicitacao} {...propsDasSeguintes} />
      )}
    </div>
  )
}

/** Ao trocar de etapa, o foco vai para o título da nova etapa (leitor de tela e teclado). */
function useFocoAoTrocarDeEtapa(etapa: string | null) {
  const anterior = useRef(etapa)
  useEffect(() => {
    if (anterior.current === etapa) return
    anterior.current = etapa
    document.getElementById('titulo-etapa')?.focus()
  }, [etapa])
}

/** Etapas 2 a 6: cada uma recebe só a sua parte da Solicitação. */
function EtapaSeguinte({
  numero,
  solicitacao,
  total,
  titulos,
  limites,
  aoSalvar,
  irPara,
}: {
  numero: number
  solicitacao: SolicitacaoAberta
  total: number
  titulos: string[]
  limites: OpcoesDaSolicitacao['limites']
  aoSalvar: () => void
  irPara: (destino: Destino) => void
}) {
  const comuns = { casoId: solicitacao.casoId, numero, total, titulo: titulos[numero - 1], limites, aoSalvar, irPara }
  switch (numero) {
    case 2:
      return <EtapaContextualizacao {...comuns} inicial={solicitacao.contextualizacao} />
    case 3:
      return <EtapaHistoria {...comuns} inicial={solicitacao.historia} />
    case 4:
      return <EtapaFamiliaETerritorio {...comuns} inicial={solicitacao.familiaETerritorio} />
    case 5:
      return <EtapaAvaliacao {...comuns} inicial={solicitacao.avaliacao} />
    default:
      return <EtapaParticipacao {...comuns} inicial={solicitacao.participacao} />
  }
}
