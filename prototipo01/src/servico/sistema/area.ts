import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { restaurarDadosDeDemonstracao } from '../nucleo/carga-dados-demo'
import { sucesso, type Resultado } from '../resultado'

export interface IdentificacaoDoSistema {
  nome: string
  slogan: string
  aviso: string
  /** Instante atual em ISO 8601 (UTC), pelo relógio injetado. */
  agora: string
}

function criar(ctx: Contexto) {
  return {
    identificar(): Resultado<IdentificacaoDoSistema> {
      return sucesso({
        nome: 'Telematriciamento',
        slogan: 'Apoio compartilhado para o cuidado',
        aviso: 'Protótipo — todos os dados são fictícios',
        agora: agora(ctx),
      })
    },

    /**
     * Botão da faixa (US 10): apaga todo o estado, inclusive as sessões, e recarrega os dados de
     * demonstração. Não exige sessão: o tutor pode restaurar até da tela de entrada.
     */
    restaurarDadosDeDemonstracao(): Resultado<null> {
      restaurarDadosDeDemonstracao(ctx)
      return sucesso(null)
    },
  }
}

export const area = definirArea('sistema', criar)

declare module '../nucleo/areas' {
  interface Areas {
    sistema: ReturnType<typeof criar>
  }
}
