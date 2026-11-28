/**
 * Quem vê um Caso (spec #1, "Organização, Contas e visibilidade"), para as áreas que mostram algo
 * do Caso a Contas de vários Perfis (Anexos, e depois Análise, Reunião…):
 * - o Profissional da UBS vê os Casos da sua UBS, de todas as eSF;
 * - o Profissional de Referência e o Matriciador veem os Casos enviados à sua Equipe;
 * - o Coordenador da RAPS lê tudo;
 * - o Administrador do sistema não vê Casos.
 */
import type { Conta } from '../contas/repositorio'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import type { Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { casos, type Caso } from './repositorio'

/**
 * `true` se o Caso foi enviado à Equipe da Conta: a do Matriciador, ou qualquer Equipe do CAPS do
 * Profissional de Referência (a ativa e as inativadas, que guardam o histórico; RN13, ADR 0006).
 */
function enviadoAEquipeDaConta(ctx: Contexto, conta: Conta, caso: Caso): boolean {
  const equipeId = caso.solicitacao.identificacao.equipeId
  if (!equipeId) return false
  if (conta.perfil === 'MATRICIADOR') return conta.equipeId === equipeId
  if (conta.perfil === 'PROFISSIONAL_REFERENCIA') return equipesDeMatriciamento.obter(ctx, equipeId)?.capsId === conta.capsId
  return false
}

function podeVer(ctx: Contexto, conta: Conta, caso: Caso): boolean {
  switch (conta.perfil) {
    case 'PROFISSIONAL_UBS':
      return caso.ubsId === conta.ubsId
    case 'COORDENADOR_RAPS':
      return true
    case 'PROFISSIONAL_REFERENCIA':
    case 'MATRICIADOR':
      return caso.estado !== 'RASCUNHO' && enviadoAEquipeDaConta(ctx, conta, caso)
    default:
      return false
  }
}

/** O Caso, se a Conta pode vê-lo; senão `NAO_ENCONTRADO` ou `SEM_PERMISSAO`. */
export function casoVisivel(ctx: Contexto, conta: Conta, casoId: string): Resultado<Caso> {
  const caso = casos.obter(ctx, casoId)
  if (!caso) return falha(CODIGOS.NAO_ENCONTRADO, 'Caso não encontrado.')
  if (!podeVer(ctx, conta, caso)) return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: este Caso não está visível para a sua Conta.')
  return sucesso(caso)
}
