import type { EtapaDaSolicitacao, OpcoesDaSolicitacao, Solicitacao } from '@/servico/caso/area'
import type { Destino } from './use-etapa'

/** O que a `TelaSolicitacao` passa a cada uma das etapas 2 a 6. */
export interface PropsDaEtapa<E extends EtapaDaSolicitacao> {
  casoId: string
  inicial: Solicitacao[E]
  numero: number
  total: number
  titulo: string
  limites: OpcoesDaSolicitacao['limites']
  aoSalvar: () => void
  irPara: (destino: Destino) => void
}
