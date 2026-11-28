import { colecao } from '../nucleo/colecao'

/** Carimbo da última alteração feita pelo Administrador do sistema (RNF06). */
interface Carimbo {
  /** ISO 8601. Ausente nos registros dos dados de demonstração. */
  alteradaEm?: string
  /** ID da Conta que alterou. */
  alteradaPor?: string
}

/** Território que agrupa UBS e CAPS. Usada, só é inativada, nunca excluída (RN13). */
export interface Regiao extends Carimbo {
  id: string
  nome: string
  ativa: boolean
}

export type TipoDeCaps = 'GERAL' | 'AD' | 'I'

export const ROTULO_DO_TIPO_DE_CAPS: Record<TipoDeCaps, string> = {
  GERAL: 'CAPS Geral',
  AD: 'CAPS AD',
  I: 'CAPS i',
}

/** UBS ou CAPS de uma Região (RN01). */
export type UnidadeDeSaude = Carimbo & { id: string; nome: string; regiaoId: string; ativa: boolean } & (
  | { tipo: 'UBS' }
  | { tipo: 'CAPS'; tipoCaps: TipoDeCaps }
)

/** Equipe de Saúde da Família (eSF): lista fixa por UBS, vinda dos dados de demonstração. */
export interface EquipeDeSaudeDaFamilia {
  id: string
  nome: string
  ubsId: string
}

export const regioes = colecao<Regiao>('regioes')
export const unidades = colecao<UnidadeDeSaude>('unidades')
export const equipesDeSaudeDaFamilia = colecao<EquipeDeSaudeDaFamilia>('equipes-saude-familia')
