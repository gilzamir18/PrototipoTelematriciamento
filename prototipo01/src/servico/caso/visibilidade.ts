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

/** Equipe de matriciamento da Conta: a do CAPS do Profissional de Referência ou a do Matriciador. */
function equipeDaConta(ctx: Contexto, conta: Conta): string | undefined {
  if (conta.perfil === 'MATRICIADOR') return conta.equipeId
  if (conta.perfil === 'PROFISSIONAL_REFERENCIA') {
    return equipesDeMatriciamento.listar(ctx).find((equipe) => equipe.capsId === conta.capsId)?.id
  }
  return undefined
}

function podeVer(ctx: Contexto, conta: Conta, caso: Caso): boolean {
  switch (conta.perfil) {
    case 'PROFISSIONAL_UBS':
      return caso.ubsId === conta.ubsId
    case 'COORDENADOR_RAPS':
      return true
    case 'PROFISSIONAL_REFERENCIA':
    case 'MATRICIADOR': {
      const equipeId = equipeDaConta(ctx, conta)
      return caso.estado !== 'RASCUNHO' && !!equipeId && caso.solicitacao.identificacao.equipeId === equipeId
    }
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
