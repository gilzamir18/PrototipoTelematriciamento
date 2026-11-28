import { definirDadosDemo } from '../nucleo/dados-demo'
import { unidades } from '../organizacao/repositorio'
import { equipesDeMatriciamento } from './repositorio'

/** Uma Equipe de matriciamento ativa em cada CAPS (US 144). ID: `equipe-<id do CAPS>`. */
export const dadosDemo = definirDadosDemo({
  ordem: 20,
  versao: 1,
  carregar(ctx) {
    for (const caps of unidades.listar(ctx)) {
      if (caps.tipo !== 'CAPS') continue
      equipesDeMatriciamento.gravar(ctx, {
        id: `equipe-${caps.id}`,
        nome: `Equipe de matriciamento do ${caps.nome}`,
        capsId: caps.id,
        ativa: true,
      })
    }
  },
})
