import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { definirArea } from '../nucleo/areas'
import type { Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { criarCadastros } from './cadastros'
import { equipesDeSaudeDaFamilia, regioes, ROTULO_DO_TIPO_DE_CAPS, unidades } from './repositorio'

interface Referencia {
  id: string
  nome: string
}

export interface MinhaUbs {
  ubs: Referencia
  esf: Referencia
  regiao: Referencia
}

export interface PanoramaDaRede {
  regioes: {
    id: string
    nome: string
    ubs: { id: string; nome: string; esf: string[] }[]
    caps: { id: string; nome: string; tipo: string; equipe: string | null }[]
  }[]
}

const ref = ({ id, nome }: Referencia): Referencia => ({ id, nome })

function criar(ctx: Contexto) {
  return {
    ...criarCadastros(ctx),

    /** Vínculo do Profissional da UBS, para a tela inicial dele. */
    minhaUbs(sessao: Sessao): Resultado<MinhaUbs> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const ubs = unidades.obter(ctx, conta.ubsId)
      const esf = equipesDeSaudeDaFamilia.obter(ctx, conta.esfId)
      const regiao = ubs && regioes.obter(ctx, ubs.regiaoId)
      if (!ubs || !esf || !regiao) return falha(CODIGOS.NAO_ENCONTRADO, 'A UBS desta Conta não foi encontrada.')
      return sucesso({ ubs: ref(ubs), esf: ref(esf), regiao: ref(regiao) })
    },

    /** Regiões ativas com as suas UBS (e eSF) e CAPS (e Equipe) ativos, só para leitura. */
    panorama(sessao: Sessao): Resultado<PanoramaDaRede> {
      const autorizacao = autorizar(ctx, sessao, ['ADMINISTRADOR', 'COORDENADOR_RAPS'])
      if (!autorizacao.ok) return autorizacao
      const regioesAtivas = regioes.listar(ctx).filter((regiao) => regiao.ativa)
      const todasAsUnidades = unidades.listar(ctx).filter((unidade) => unidade.ativa)
      const esfs = equipesDeSaudeDaFamilia.listar(ctx)
      const equipes = equipesDeMatriciamento.listar(ctx).filter((equipe) => equipe.ativa)
      return sucesso({
        regioes: regioesAtivas.map((regiao) => {
          const daRegiao = todasAsUnidades.filter((unidade) => unidade.regiaoId === regiao.id)
          return {
            ...ref(regiao),
            ubs: daRegiao
              .filter((unidade) => unidade.tipo === 'UBS')
              .map((ubs) => ({
                ...ref(ubs),
                esf: esfs.filter((esf) => esf.ubsId === ubs.id).map((esf) => esf.nome),
              })),
            caps: daRegiao.flatMap((caps) =>
              caps.tipo === 'CAPS'
                ? [
                    {
                      ...ref(caps),
                      tipo: ROTULO_DO_TIPO_DE_CAPS[caps.tipoCaps],
                      equipe: equipes.find((equipe) => equipe.capsId === caps.id)?.nome ?? null,
                    },
                  ]
                : [],
            ),
          }
        }),
      })
    },
  }
}

export const area = definirArea('organizacao', criar)

declare module '../nucleo/areas' {
  interface Areas {
    organizacao: ReturnType<typeof criar>
  }
}
