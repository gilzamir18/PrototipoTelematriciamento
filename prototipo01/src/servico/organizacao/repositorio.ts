import { colecao } from '../nucleo/colecao'

/** Território que agrupa UBS e CAPS. */
export interface Regiao {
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
export type UnidadeDeSaude = { id: string; nome: string; regiaoId: string; ativa: boolean } & (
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
