/**
 * Quem participa de uma Reunião de matriciamento com a sua Conta (spec #1, "Participantes com
 * Conta"), para o andamento, o Registro do encontro e a sala:
 * - a "Equipe da Reunião": o Profissional de Referência da Equipe e os Matriciadores da composição;
 * - por Caso, os Profissionais da UBS da eSF do Caso, quando "Equipe da UBS" está marcada.
 */
import { casos } from '../caso/repositorio'
import { contas, type Conta } from '../contas/repositorio'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import type { Contexto } from '../nucleo/contexto'
import type { CasoNaReuniao, Reuniao } from './repositorio'

/** `true` se a Conta é o Profissional de Referência da Equipe da Reunião ou um Matriciador da composição. */
export function ehDaEquipeDaReuniao(ctx: Contexto, conta: Conta, reuniao: Reuniao): boolean {
  if (conta.perfil === 'MATRICIADOR') return reuniao.composicao.includes(conta.id)
  if (conta.perfil === 'PROFISSIONAL_REFERENCIA') return equipesDeMatriciamento.obter(ctx, reuniao.equipeId)?.capsId === conta.capsId
  return false
}

/** As Contas ativas dos Profissionais da UBS que participam do Caso: os da eSF dele, se "Equipe da UBS" está marcada. */
export function contasDaUbsNoCaso(ctx: Contexto, item: CasoNaReuniao): Conta[] {
  const esfId = casos.obter(ctx, item.casoId)?.solicitacao.identificacao.esfId
  if (!item.participantes.equipeDaUbs || !esfId) return []
  return contas.listar(ctx).filter((conta) => conta.perfil === 'PROFISSIONAL_UBS' && conta.ativa && conta.esfId === esfId)
}

/** `true` se a Conta participa da discussão do Caso: a Equipe da Reunião ou um Profissional da UBS do Caso. */
export function participaDoCaso(ctx: Contexto, conta: Conta, reuniao: Reuniao, casoId: string): boolean {
  if (ehDaEquipeDaReuniao(ctx, conta, reuniao)) return true
  const item = reuniao.casos.find((caso) => caso.casoId === casoId)
  return !!item && contasDaUbsNoCaso(ctx, item).some((participante) => participante.id === conta.id)
}
