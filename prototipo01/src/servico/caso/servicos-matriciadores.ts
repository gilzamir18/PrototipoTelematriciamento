/**
 * "Serviço matriciador" da Solicitação (US 36; RN01): as Equipes de matriciamento ativas, de CAPS
 * ativos, da Região da UBS. Uma regra só, para a etapa 1, o Envio e o Caso derivado.
 */
import { equipesDeMatriciamento } from '../equipe/repositorio'
import type { Contexto } from '../nucleo/contexto'
import { unidades, type TipoDeCaps } from '../organizacao/repositorio'

export interface ServicoMatriciador {
  id: string
  nome: string
  tipoCaps: TipoDeCaps
}

/** Equipes de matriciamento ativas da Região, pelo nome do CAPS. */
export function servicosMatriciadores(ctx: Contexto, regiaoId: string): ServicoMatriciador[] {
  return equipesDeMatriciamento
    .listar(ctx)
    .flatMap((equipe) => {
      const caps = unidades.obter(ctx, equipe.capsId)
      return equipe.ativa && caps?.ativa && caps.tipo === 'CAPS' && caps.regiaoId === regiaoId
        ? [{ id: equipe.id, nome: caps.nome, tipoCaps: caps.tipoCaps }]
        : []
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** `true` se `equipeId` é um Serviço matriciador que a UBS pode escolher hoje. */
export function ehServicoMatriciadorDaUbs(ctx: Contexto, equipeId: string | null, ubsId: string): boolean {
  const ubs = unidades.obter(ctx, ubsId)
  return !!equipeId && !!ubs && servicosMatriciadores(ctx, ubs.regiaoId).some((servico) => servico.id === equipeId)
}
