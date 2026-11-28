/**
 * As 6 etapas da Solicitação (págs. 11–16) e as regras de cada uma: limites de caracteres e
 * campos obrigatórios no Envio. As etapas 2 a 6 acrescentam aqui o seu limite e a sua função
 * `pendenciasDa…`.
 */
import type { Identificacao, Solicitacao } from './repositorio'

export const ETAPAS_DA_SOLICITACAO = [
  'Identificação e solicitação',
  'Contextualização do caso',
  'História e intervenções',
  'Família e território',
  'Avaliação da equipe',
  'Participação e envio',
] as const

/** Limites de caracteres dos campos de texto, como nos mockups (US 48). */
export const LIMITES_DA_SOLICITACAO = {
  motivo: 1000,
} as const

/** Etapa 1: obrigatórios (`*` do mockup) que faltam, campo → mensagem. Vazio = etapa concluída. */
export function pendenciasDaIdentificacao(identificacao: Identificacao): Record<string, string> {
  const pendencias: Record<string, string> = {}
  if (!identificacao.esfId) pendencias.esfId = 'Escolha a Equipe solicitante.'
  if (!identificacao.dataDaSolicitacao) pendencias.dataDaSolicitacao = 'Informe a data da solicitação.'
  if (!identificacao.usuarioSusId) pendencias.usuarioSusId = 'Escolha ou cadastre o Usuário(a).'
  if (!identificacao.equipeId) pendencias.equipeId = 'Escolha o Serviço matriciador.'
  if (!identificacao.classificacaoDeRisco) {
    pendencias.classificacaoDeRisco = 'Escolha a Classificação de risco em saúde mental.'
  }
  if (identificacao.naturezaDoApoio.length === 0) {
    pendencias.naturezaDoApoio = 'Marque pelo menos uma Natureza do apoio solicitado.'
  }
  if (!identificacao.motivo.trim()) pendencias.motivo = 'Descreva o Motivo do matriciamento.'
  return pendencias
}

export interface SituacaoDaEtapa {
  numero: number
  titulo: string
  /** Sem obrigatórios faltando: o stepper mostra o ✓ (US 40). */
  concluida: boolean
}

/** Pendências de cada etapa; as que ainda não existem no protótipo nunca ficam concluídas. */
const PENDENCIAS_POR_ETAPA: ((solicitacao: Solicitacao) => Record<string, string> | null)[] = [
  (solicitacao) => pendenciasDaIdentificacao(solicitacao.identificacao),
]

export function situacaoDasEtapas(solicitacao: Solicitacao): SituacaoDaEtapa[] {
  return ETAPAS_DA_SOLICITACAO.map((titulo, posicao) => {
    const pendencias = PENDENCIAS_POR_ETAPA[posicao]?.(solicitacao) ?? null
    return { numero: posicao + 1, titulo, concluida: pendencias !== null && Object.keys(pendencias).length === 0 }
  })
}
