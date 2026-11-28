import { colecao } from '../nucleo/colecao'
import type { AcaoDaReuniao, EstadoDaReuniao, SituacaoDoCaso } from './maquina-de-estados'

/** PRESENCIAL: na UBS, no CAPS ou em outro espaço pactuado (local obrigatório, RF19). REMOTO: sala da plataforma. */
export type Modalidade = 'PRESENCIAL' | 'REMOTO'

/** Quem participa da discussão do Caso, além da Equipe da Reunião (US 93). */
export interface ParticipantesDoCaso {
  /** Equipe da UBS (solicitante): os Profissionais da UBS da eSF do Caso entram com a sua Conta. */
  equipeDaUbs: boolean
  usuario: boolean
  /** Família ou responsável. */
  familia: boolean
  /** "Outros (especificar)": `null` quando não marcado; senão, o texto livre. */
  outros: string | null
}

/** Um Caso na Reunião, com o seu horário e tratado à parte (ADR 0009). */
export interface CasoNaReuniao {
  casoId: string
  /** `HH:MM` em Brasília, no dia da Reunião: reagendar muda a data e mantém o horário. */
  horario: string
  duracaoEmMinutos: number
  participantes: ParticipantesDoCaso
  /** Objetivos do encontro para o Caso (até 500 caracteres). */
  objetivos: string
  /** Só muda por `aplicarNaSituacao` (`aplicar.ts`). */
  situacao: SituacaoDoCaso
  inicioReal: string | null
  fimReal: string | null
  incluidoEm: string
  incluidoPor: string
}

/** Linha do histórico da Reunião: cada ação da máquina de estados, com quem e quando. */
export interface EventoDaReuniao {
  acao: AcaoDaReuniao
  de: EstadoDaReuniao | null
  para: EstadoDaReuniao
  contaId: string
  em: string
  /** O Caso da ação, quando ela é sobre um Caso (incluir, retirar, abrir…). */
  casoId?: string
}

/** Encontro de uma Equipe de matriciamento em que vários Casos são discutidos, cada um no seu horário (GLOSSARY). */
export interface Reuniao {
  id: string
  equipeId: string
  modalidade: Modalidade
  /** `AAAA-MM-DD`. */
  data: string
  /** Horário de início agendado, `HH:MM` em Brasília. */
  inicio: string
  /** Obrigatório no presencial; `null` no remoto (a sala é a da plataforma). */
  local: string | null
  /** Ids das Contas dos Matriciadores da Equipe que participam (1 ou mais). */
  composicao: string[]
  /** Só muda por `aplicarNaReuniao` (`aplicar.ts`). */
  estado: EstadoDaReuniao
  inicioReal: string | null
  fimReal: string | null
  casos: CasoNaReuniao[]
  historico: EventoDaReuniao[]
  criadoEm: string
  criadoPor: string
  alteradoEm: string
  alteradoPor: string
}

export const reunioes = colecao<Reuniao>('reunioes')
