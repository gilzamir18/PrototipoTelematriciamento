/**
 * Aviso de conflito de horário entre Reuniões (spec #1, "Horários"; US 91): sem recusar, o serviço
 * avisa quando um Matriciador da composição ou a eSF do Caso já tem outro Caso no mesmo intervalo,
 * em outra Reunião AGENDADA ou EM_ANDAMENTO. Dentro da mesma Reunião, a sobreposição é recusada
 * (`errosDoCasoNaReuniaoAgendada`, em `validacao.ts`).
 *
 * O aviso vai só à Equipe que agenda: diz quem está ocupado e quando, sem revelar o outro Caso.
 * O CAPS só é dito quando a outra Reunião é da mesma Equipe: dizer que a eSF tem um Caso com outra
 * Equipe revelaria a ela um Caso que não lhe foi enviado (spec, "Organização, Contas e visibilidade").
 */
import { casos } from '../caso/repositorio'
import { contas } from '../contas/repositorio'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import type { Contexto } from '../nucleo/contexto'
import { equipesDeSaudeDaFamilia, unidades } from '../organizacao/repositorio'
import { somarMinutos } from './horarios'
import type { EstadoDaReuniao, SituacaoDoCaso } from './maquina-de-estados'
import { reunioes, type Reuniao } from './repositorio'
import { seSobrepoem } from './validacao'

export interface AvisoDeConflito {
  /** Quem tem o outro Caso: um Matriciador da composição ou a eSF do Caso. */
  tipo: 'MATRICIADOR' | 'ESF'
  mensagem: string
}

const EM_CURSO: readonly EstadoDaReuniao[] = ['AGENDADA', 'EM_ANDAMENTO']
/** Casos que ainda vão ocupar o horário: os encerrados e os não discutidos já liberaram a agenda. */
const OCUPAM_O_HORARIO: readonly SituacaoDoCaso[] = ['AGUARDANDO', 'EM_DISCUSSAO']

const esfDoCaso = (ctx: Contexto, casoId: string) => casos.obter(ctx, casoId)?.solicitacao.identificacao.esfId ?? null

function nomeDoCaps(ctx: Contexto, equipeId: string): string {
  const equipe = equipesDeMatriciamento.obter(ctx, equipeId)
  return (equipe && unidades.obter(ctx, equipe.capsId)?.nome) ?? 'outro CAPS'
}

/** Os avisos para o Caso `casoId` da Reunião `reuniao` (já com o Caso no seu horário). */
export function avisosDeConflito(ctx: Contexto, reuniao: Reuniao, casoId: string): AvisoDeConflito[] {
  const caso = reuniao.casos.find((item) => item.casoId === casoId)
  if (!caso) return []
  const esfId = esfDoCaso(ctx, casoId)
  const avisos: AvisoDeConflito[] = []
  const outras = reunioes
    .listar(ctx)
    .filter((outra) => outra.id !== reuniao.id && outra.data === reuniao.data && EM_CURSO.includes(outra.estado))
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
  for (const outra of outras) {
    const ondeEsta =
      outra.equipeId === reuniao.equipeId ? `em outra Reunião (${nomeDoCaps(ctx, outra.equipeId)})` : 'em outra Reunião de matriciamento'
    const quando = (item: { horario: string; duracaoEmMinutos: number }) =>
      `das ${item.horario} às ${somarMinutos(item.horario, item.duracaoEmMinutos)}, ${ondeEsta}`
    const cruzados = outra.casos.filter((item) => OCUPAM_O_HORARIO.includes(item.situacao) && seSobrepoem(item, caso))
    if (cruzados.length === 0) continue
    for (const contaId of reuniao.composicao.filter((id) => outra.composicao.includes(id))) {
      const nome = contas.obter(ctx, contaId)?.nome ?? 'Um Matriciador'
      avisos.push({ tipo: 'MATRICIADOR', mensagem: `${nome} já tem outro Caso ${quando(cruzados[0])}.` })
    }
    const daEsf = esfId ? cruzados.find((item) => esfDoCaso(ctx, item.casoId) === esfId) : undefined
    if (daEsf && esfId) {
      const esf = equipesDeSaudeDaFamilia.obter(ctx, esfId)?.nome ?? 'eSF do Caso'
      avisos.push({ tipo: 'ESF', mensagem: `A ${esf} já tem outro Caso ${quando(daEsf)}.` })
    }
  }
  return avisos
}
