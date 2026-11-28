/**
 * Validações do agendamento (spec #1, "Reunião de matriciamento"; US 85–89, 93, 94): modalidade e
 * local (RF19), data e início sem momento passado, composição só com Matriciadores ativos da
 * Equipe, horário do Caso não anterior ao início, duração e objetivos. Devolve todos os campos com
 * problema de uma vez (RNF04), com a chave do campo e a mensagem em pt-BR.
 */
import { contas } from '../contas/repositorio'
import type { Contexto } from '../nucleo/contexto'
import { ehDataValida, hoje } from '../nucleo/datas'
import { comoHora, ehFuturo, ehHoraValida, emMinutos } from './horarios'
import type { Modalidade, ParticipantesDoCaso } from './repositorio'

export const LIMITE_DOS_OBJETIVOS = 500
export const LIMITE_DO_LOCAL = 200
export const LIMITE_DE_OUTROS = 200
export const DURACAO_PADRAO_EM_MINUTOS = 60
export const DURACAO_MAXIMA_EM_MINUTOS = 240

const MINUTOS_NO_DIA = 24 * 60

/** O dia e o início da Reunião. */
export interface DiaDaReuniao {
  data: string
  inicio: string
}

/** O Caso na Reunião, como o modal o envia. */
export interface HorarioEDadosDoCaso {
  horario: string
  duracaoEmMinutos: number
  participantes: ParticipantesDoCaso
  objetivos: string
}

type Campos = Record<string, string>

/** Modalidade, local, data, início e composição da Reunião nova. */
export function errosDaReuniao(
  ctx: Contexto,
  equipeId: string,
  reuniao: DiaDaReuniao & { modalidade: Modalidade | null; local: string; composicao: string[] },
): Campos {
  const campos: Campos = {}
  if (reuniao.modalidade !== 'PRESENCIAL' && reuniao.modalidade !== 'REMOTO') {
    campos.modalidade = 'Escolha a modalidade do encontro: presencial ou remoto.'
  } else if (reuniao.modalidade === 'PRESENCIAL') {
    const local = reuniao.local.trim()
    if (!local) campos.local = 'Informe o local do encontro presencial (na UBS, no CAPS ou em outro espaço pactuado).'
    else if (local.length > LIMITE_DO_LOCAL) campos.local = `O local pode ter até ${LIMITE_DO_LOCAL} caracteres.`
  }
  if (!ehDataValida(reuniao.data)) campos.data = 'Informe uma data válida.'
  else if (reuniao.data < hoje(ctx)) campos.data = 'A data não pode estar no passado.'
  else if (!ehHoraValida(reuniao.inicio)) campos.inicio = 'Informe o horário de início no formato HH:MM.'
  else if (!ehFuturo(reuniao.data, reuniao.inicio, ctx.relogio())) campos.inicio = 'O horário de início já passou. Escolha um horário futuro.'
  const composicao = errosDaComposicao(ctx, equipeId, reuniao.composicao)
  if (composicao) campos.composicao = composicao
  return campos
}

/** A composição tem pelo menos 1 Matriciador, e todos são Matriciadores ativos da Equipe (US 88). */
export function errosDaComposicao(ctx: Contexto, equipeId: string, composicao: string[]): string | undefined {
  if (composicao.length === 0) return 'Selecione pelo menos um Matriciador da Equipe.'
  const daEquipe = composicao.every((contaId) => {
    const conta = contas.obter(ctx, contaId)
    return conta?.perfil === 'MATRICIADOR' && conta.ativa && conta.equipeId === equipeId
  })
  return daEquipe ? undefined : 'A composição só pode ter Matriciadores ativos da Equipe.'
}

/** Horário, duração, participantes e objetivos do Caso na Reunião (US 89, 93, 94). */
export function errosDoCasoNaReuniao(dia: DiaDaReuniao, caso: HorarioEDadosDoCaso): Campos {
  const campos: Campos = {}
  const { horario, duracaoEmMinutos } = caso
  if (!ehHoraValida(horario)) campos['caso.horario'] = 'Informe o horário do Caso no formato HH:MM.'
  else if (ehHoraValida(dia.inicio) && emMinutos(horario) < emMinutos(dia.inicio)) {
    campos['caso.horario'] = 'O horário do Caso não pode ser anterior ao início da Reunião.'
  }
  if (!Number.isInteger(duracaoEmMinutos) || duracaoEmMinutos < 1 || duracaoEmMinutos > DURACAO_MAXIMA_EM_MINUTOS) {
    campos['caso.duracaoEmMinutos'] = `Informe a duração em minutos, de 1 a ${DURACAO_MAXIMA_EM_MINUTOS}.`
  } else if (ehHoraValida(horario) && emMinutos(horario) + duracaoEmMinutos > MINUTOS_NO_DIA) {
    campos['caso.duracaoEmMinutos'] = 'A discussão do Caso precisa terminar no mesmo dia.'
  }
  const { outros } = caso.participantes
  if (outros !== null) {
    if (!outros.trim()) campos['caso.participantes.outros'] = 'Especifique quem são os outros participantes, ou desmarque "Outros".'
    else if (outros.trim().length > LIMITE_DE_OUTROS) {
      campos['caso.participantes.outros'] = `"Outros" pode ter até ${LIMITE_DE_OUTROS} caracteres.`
    }
  }
  const objetivos = caso.objetivos.trim()
  if (!objetivos) campos['caso.objetivos'] = 'Descreva os objetivos do encontro para o Caso.'
  else if (objetivos.length > LIMITE_DOS_OBJETIVOS) {
    campos['caso.objetivos'] = `Os objetivos podem ter até ${LIMITE_DOS_OBJETIVOS} caracteres.`
  }
  return campos
}

/** Junta os campos com problema na mensagem do `CAMPOS_INVALIDOS`. */
export function mensagemDosCampos(campos: Campos): string {
  const total = Object.keys(campos).length
  return total === 1 ? 'Corrija o campo indicado para agendar.' : `Corrija os ${total} campos indicados para agendar.`
}

/** Um Caso já marcado na Reunião, pelo seu horário. */
type HorarioDoCaso = { casoId: string; horario: string; duracaoEmMinutos: number }

/** `true` se os intervalos `[horário, horário + duração)` dos dois Casos se cruzam. */
export function seSobrepoem(a: Omit<HorarioDoCaso, 'casoId'>, b: Omit<HorarioDoCaso, 'casoId'>): boolean {
  const inicioA = emMinutos(a.horario)
  const inicioB = emMinutos(b.horario)
  return inicioA < inicioB + b.duracaoEmMinutos && inicioB < inicioA + a.duracaoEmMinutos
}

/**
 * O Caso que entra numa Reunião já agendada (incluir; depois, mudar o horário): as regras de
 * `errosDoCasoNaReuniao`, o horário ainda no futuro e sem sobreposição com os outros Casos da
 * Reunião (US 90). O próprio Caso, se já estiver na Reunião, não conta.
 */
export function errosDoCasoNaReuniaoAgendada(
  ctx: Contexto,
  reuniao: DiaDaReuniao & { casos: readonly HorarioDoCaso[] },
  caso: HorarioEDadosDoCaso & { casoId: string },
): Campos {
  const campos = errosDoCasoNaReuniao(reuniao, caso)
  if (campos['caso.horario'] || campos['caso.duracaoEmMinutos']) return campos
  if (!ehFuturo(reuniao.data, caso.horario, ctx.relogio())) {
    return { ...campos, 'caso.horario': 'O horário do Caso já passou. Escolha um horário futuro.' }
  }
  const outro = reuniao.casos.find((item) => item.casoId !== caso.casoId && seSobrepoem(item, caso))
  if (outro) {
    const fim = comoHora(emMinutos(outro.horario) + outro.duracaoEmMinutos)
    return {
      ...campos,
      'caso.horario': `O horário se sobrepõe ao de outro Caso desta Reunião (das ${outro.horario} às ${fim}). Escolha um horário livre.`,
    }
  }
  return campos
}
