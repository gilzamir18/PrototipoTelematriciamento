import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { definirArea } from '../nucleo/areas'
import type { Contexto } from '../nucleo/contexto'
import { regioes, ROTULO_DO_TIPO_DE_CAPS, unidades } from '../organizacao/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { equipesDeMatriciamento } from './repositorio'

export interface MinhaEquipe {
  caps: { id: string; nome: string; tipo: string }
  /** Nula enquanto o Profissional de Referência não criar a Equipe do CAPS (US 25). */
  equipe: { id: string; nome: string } | null
  regiao: { id: string; nome: string }
}

function criar(ctx: Contexto) {
  return {
    /** CAPS e Equipe de matriciamento da Conta da Equipe, para a tela inicial dela. */
    minhaEquipe(sessao: Sessao): Resultado<MinhaEquipe> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR'])
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const equipe =
        conta.perfil === 'MATRICIADOR'
          ? equipesDeMatriciamento.obter(ctx, conta.equipeId)
          : equipesDeMatriciamento.listar(ctx).find((e) => e.capsId === conta.capsId && e.ativa)
      const caps = unidades.obter(ctx, conta.perfil === 'MATRICIADOR' ? (equipe?.capsId ?? '') : conta.capsId)
      const regiao = caps && regioes.obter(ctx, caps.regiaoId)
      if (!caps || caps.tipo !== 'CAPS' || !regiao) {
        return falha(CODIGOS.NAO_ENCONTRADO, 'O CAPS desta Conta não foi encontrado.')
      }
      return sucesso({
        caps: { id: caps.id, nome: caps.nome, tipo: ROTULO_DO_TIPO_DE_CAPS[caps.tipoCaps] },
        equipe: equipe ? { id: equipe.id, nome: equipe.nome } : null,
        regiao: { id: regiao.id, nome: regiao.nome },
      })
    },
  }
}

export const area = definirArea('equipe', criar)

declare module '../nucleo/areas' {
  interface Areas {
    equipe: ReturnType<typeof criar>
  }
}
