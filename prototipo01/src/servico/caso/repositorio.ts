import { colecao } from '../nucleo/colecao'
import type { AcaoDoCaso, EstadoDoCaso, MotivoDaConclusao } from './maquina-de-estados'

export type ClassificacaoDeRisco = 'BAIXO' | 'MEDIO' | 'ALTO'

export type NaturezaDoApoio = 'TECNICO_PEDAGOGICO' | 'ASSISTENCIAL'

/** Etapa 1 da Solicitação, "Identificação e solicitação" (pág. 11). Tudo pode ficar vazio no rascunho. */
export interface Identificacao {
  /** Equipe solicitante: uma eSF da UBS do Caso. */
  esfId: string | null
  /** `AAAA-MM-DD`. */
  dataDaSolicitacao: string | null
  usuarioSusId: string | null
  /** "Serviço matriciador": uma Equipe de matriciamento ativa da Região da UBS. */
  equipeId: string | null
  classificacaoDeRisco: ClassificacaoDeRisco | null
  naturezaDoApoio: NaturezaDoApoio[]
  /** Motivo do matriciamento. */
  motivo: string
}

/**
 * Formulário em seis etapas no qual a UBS descreve o Caso (GLOSSARY). Pertence ao Caso.
 * As etapas 2 a 6 entram aqui como novas propriedades, uma por etapa.
 */
export interface Solicitacao {
  identificacao: Identificacao
}

/** Linha do histórico do Caso: cada ação da máquina de estados, com quem e quando. */
export interface EventoDoCaso {
  acao: AcaoDoCaso
  de: EstadoDoCaso | null
  para: EstadoDoCaso
  contaId: string
  em: string
}

/** Situação de um Usuário do SUS levada por uma UBS a uma Equipe de matriciamento (GLOSSARY). */
export interface Caso {
  id: string
  /** Só muda por `aplicar` (`aplicar.ts`), que consulta `TRANSICOES` (`maquina-de-estados.ts`). */
  estado: EstadoDoCaso
  /** Preenchido quando o estado é CONCLUIDO. */
  motivoDaConclusao: MotivoDaConclusao | null
  /** A Unidade de Saúde da Solicitação é a UBS da Conta que criou o Caso. */
  ubsId: string
  /** `MAT-<ano>-<0000>`, gerado no Envio. */
  protocolo: string | null
  solicitacao: Solicitacao
  historico: EventoDoCaso[]
  criadoEm: string
  criadoPor: string
  alteradoEm: string
  alteradoPor: string
}

export const casos = colecao<Caso>('casos')
