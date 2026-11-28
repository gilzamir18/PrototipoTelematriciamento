/**
 * Máquinas de estados da Reunião de matriciamento e da situação de cada Caso nela: ponto único
 * (spec #1, "Reunião de matriciamento"), como `caso/maquina-de-estados.ts` é para o Caso.
 *
 * Toda operação que muda uma Reunião passa por `aplicarNaReuniao` (`aplicar.ts`), que consulta
 * `transicionarReuniao`; toda mudança na situação de um Caso da Reunião passa por
 * `aplicarNaSituacao`, que consulta `transicionarSituacao`. As condições de cada linha (horários,
 * composição, Ata, "a partir do dia agendado"…) ficam na operação, que só chama `aplicar…` depois
 * de conferi-las. O vínculo ("Equipe da Reunião": o Profissional de Referência da Equipe ou um
 * Matriciador da composição) também é conferido pela operação.
 *
 * Para acrescentar uma ação, inclua a linha na tabela; não espalhe `reuniao.estado = …` nem
 * `situacao = …` pelas operações. Ações que não mudam o estado ficam com `para` igual a `de`.
 */
import type { Perfil } from '../contas/repositorio'
import { falha, sucesso, type Resultado } from '../resultado'

export type EstadoDaReuniao = 'AGENDADA' | 'EM_ANDAMENTO' | 'REALIZADA' | 'CANCELADA'

export type AcaoDaReuniao =
  | 'AGENDAR_COM_CASO'
  | 'INCLUIR_CASO'
  | 'RETIRAR_CASO'
  | 'MUDAR_HORARIO_DO_CASO'
  | 'REAGENDAR'
  | 'ALTERAR_COMPOSICAO'
  | 'CANCELAR'
  | 'RETIRAR_UNICO_CASO'
  | 'INICIAR'
  | 'ABRIR_CASO'
  | 'ENCERRAR_CASO'
  | 'MARCAR_NAO_DISCUTIDO'
  | 'ENCERRAR'

export interface TransicaoDaReuniao {
  /** `null`: a ação cria a Reunião. */
  de: EstadoDaReuniao | null
  acao: AcaoDaReuniao
  para: EstadoDaReuniao
  /** Perfis que podem fazer a ação (coluna "Quem"); o vínculo é conferido pela operação. */
  perfis: readonly Perfil[]
}

const REFERENCIA = ['PROFISSIONAL_REFERENCIA'] as const
/** "Equipe da Reunião": o Profissional de Referência ou um Matriciador da composição. */
const EQUIPE_DA_REUNIAO = ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR'] as const

/** A tabela da spec, linha a linha. */
export const TRANSICOES_DA_REUNIAO: readonly TransicaoDaReuniao[] = [
  { de: null, acao: 'AGENDAR_COM_CASO', para: 'AGENDADA', perfis: REFERENCIA },
  { de: 'AGENDADA', acao: 'INCLUIR_CASO', para: 'AGENDADA', perfis: REFERENCIA },
  { de: 'AGENDADA', acao: 'RETIRAR_CASO', para: 'AGENDADA', perfis: REFERENCIA },
  { de: 'AGENDADA', acao: 'MUDAR_HORARIO_DO_CASO', para: 'AGENDADA', perfis: REFERENCIA },
  { de: 'AGENDADA', acao: 'REAGENDAR', para: 'AGENDADA', perfis: REFERENCIA },
  { de: 'AGENDADA', acao: 'ALTERAR_COMPOSICAO', para: 'AGENDADA', perfis: REFERENCIA },
  { de: 'AGENDADA', acao: 'CANCELAR', para: 'CANCELADA', perfis: REFERENCIA },
  { de: 'AGENDADA', acao: 'RETIRAR_UNICO_CASO', para: 'CANCELADA', perfis: REFERENCIA },
  { de: 'AGENDADA', acao: 'INICIAR', para: 'EM_ANDAMENTO', perfis: EQUIPE_DA_REUNIAO },
  { de: 'EM_ANDAMENTO', acao: 'ABRIR_CASO', para: 'EM_ANDAMENTO', perfis: EQUIPE_DA_REUNIAO },
  { de: 'EM_ANDAMENTO', acao: 'ENCERRAR_CASO', para: 'EM_ANDAMENTO', perfis: EQUIPE_DA_REUNIAO },
  { de: 'EM_ANDAMENTO', acao: 'MARCAR_NAO_DISCUTIDO', para: 'EM_ANDAMENTO', perfis: EQUIPE_DA_REUNIAO },
  { de: 'EM_ANDAMENTO', acao: 'ENCERRAR', para: 'REALIZADA', perfis: EQUIPE_DA_REUNIAO },
]

/** Situação de um Caso na Reunião: AGUARDANDO → EM_DISCUSSAO → ENCERRADO, ou AGUARDANDO → NAO_DISCUTIDO. */
export type SituacaoDoCaso = 'AGUARDANDO' | 'EM_DISCUSSAO' | 'ENCERRADO' | 'NAO_DISCUTIDO'

/** Ações da Reunião que mudam a situação de um Caso nela. */
export type AcaoNaSituacao = Extract<AcaoDaReuniao, 'AGENDAR_COM_CASO' | 'INCLUIR_CASO' | 'ABRIR_CASO' | 'ENCERRAR_CASO' | 'MARCAR_NAO_DISCUTIDO'>

export const TRANSICOES_DA_SITUACAO: readonly { de: SituacaoDoCaso | null; acao: AcaoNaSituacao; para: SituacaoDoCaso }[] = [
  { de: null, acao: 'AGENDAR_COM_CASO', para: 'AGUARDANDO' },
  { de: null, acao: 'INCLUIR_CASO', para: 'AGUARDANDO' },
  { de: 'AGUARDANDO', acao: 'ABRIR_CASO', para: 'EM_DISCUSSAO' },
  { de: 'EM_DISCUSSAO', acao: 'ENCERRAR_CASO', para: 'ENCERRADO' },
  { de: 'AGUARDANDO', acao: 'MARCAR_NAO_DISCUTIDO', para: 'NAO_DISCUTIDO' },
]

export const CODIGOS_DA_REUNIAO = {
  /** A ação não vale no estado atual da Reunião ou na situação do Caso nela. */
  TRANSICAO_INVALIDA_DA_REUNIAO: 'TRANSICAO_INVALIDA_DA_REUNIAO',
  /** "Iniciar reunião" antes do dia agendado (US 104). */
  ANTES_DO_DIA_AGENDADO: 'ANTES_DO_DIA_AGENDADO',
  /** Abrir um Caso com outro ainda em discussão: um Caso por vez (US 106). */
  OUTRO_CASO_EM_DISCUSSAO: 'OUTRO_CASO_EM_DISCUSSAO',
} as const

export const ROTULO_DO_ESTADO_DA_REUNIAO: Record<EstadoDaReuniao, string> = {
  AGENDADA: 'Agendada',
  EM_ANDAMENTO: 'Em andamento',
  REALIZADA: 'Realizada',
  CANCELADA: 'Cancelada',
}

export const ROTULO_DA_SITUACAO: Record<SituacaoDoCaso, string> = {
  AGUARDANDO: 'Aguardando',
  EM_DISCUSSAO: 'Em discussão',
  ENCERRADO: 'Encerrado',
  NAO_DISCUTIDO: 'Não discutido',
}

/** Perfis que podem fazer a ação em algum estado: use no `autorizar` da operação. */
export function perfisDaAcaoNaReuniao(acao: AcaoDaReuniao): readonly Perfil[] {
  return [...new Set(TRANSICOES_DA_REUNIAO.filter((t) => t.acao === acao).flatMap((t) => t.perfis))]
}

/** Confere se `acao` vale no estado `de` da Reunião (`null` para criá-la) e devolve a linha da tabela. */
export function transicionarReuniao(de: EstadoDaReuniao | null, acao: AcaoDaReuniao): Resultado<TransicaoDaReuniao> {
  const transicao = TRANSICOES_DA_REUNIAO.find((t) => t.de === de && t.acao === acao)
  if (transicao) return sucesso(transicao)
  return falha(
    CODIGOS_DA_REUNIAO.TRANSICAO_INVALIDA_DA_REUNIAO,
    de
      ? `Esta ação não está disponível para uma Reunião ${ROTULO_DO_ESTADO_DA_REUNIAO[de].toLowerCase()}.`
      : 'Esta ação precisa de uma Reunião.',
  )
}

/** Confere se `acao` vale para um Caso na situação `de` (`null` ao entrar na Reunião) e devolve a nova situação. */
export function transicionarSituacao(de: SituacaoDoCaso | null, acao: AcaoNaSituacao): Resultado<SituacaoDoCaso> {
  const transicao = TRANSICOES_DA_SITUACAO.find((t) => t.de === de && t.acao === acao)
  if (transicao) return sucesso(transicao.para)
  return falha(
    CODIGOS_DA_REUNIAO.TRANSICAO_INVALIDA_DA_REUNIAO,
    de ? `Esta ação não está disponível para um Caso "${ROTULO_DA_SITUACAO[de].toLowerCase()}".` : 'Esta ação precisa de um Caso da Reunião.',
  )
}
