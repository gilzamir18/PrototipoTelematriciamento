import { definirDadosDemo } from '../nucleo/dados-demo'
import { CAPS_SEM_EQUIPE } from '../organizacao/dados-demo'
import { unidades } from '../organizacao/repositorio'
import { equipesDeMatriciamento } from './repositorio'

/**
 * Uma Equipe de matriciamento ativa em cada CAPS (US 144), menos o CAPS i Vila Nova, cuja Equipe
 * o Profissional de Referência cria na demonstração (US 25). ID: `equipe-<id do CAPS>`.
 */
export const dadosDemo = definirDadosDemo({
  ordem: 20,
  versao: 2,
  carregar(ctx) {
    for (const caps of unidades.listar(ctx)) {
      if (caps.tipo !== 'CAPS' || caps.id === CAPS_SEM_EQUIPE.id) continue
      equipesDeMatriciamento.gravar(ctx, {
        id: `equipe-${caps.id}`,
        nome: `Equipe de matriciamento do ${caps.nome}`,
        capsId: caps.id,
        ativa: true,
      })
    }
  },
})
