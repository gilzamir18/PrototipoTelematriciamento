import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { regioes, ROTULO_DO_TIPO_DE_CAPS, unidades } from '../organizacao/repositorio'
import { cadastrarConta, inativarConta, type DadosDeNovaConta } from '../contas/cadastro'
import { contas, type Conta } from '../contas/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { equipesDeMatriciamento, motivoDaRemocao, type EquipeDeMatriciamento } from './repositorio'

export interface MinhaEquipe {
  caps: { id: string; nome: string; tipo: string }
  /** Nula enquanto o Profissional de Referência não criar a Equipe do CAPS (US 25). */
  equipe: { id: string; nome: string } | null
  regiao: { id: string; nome: string }
}

/** Pessoa da Equipe de matriciamento, como aparece na composição (US 29). */
export interface IntegranteDaEquipe {
  contaId: string
  nome: string
  email: string
  categoriaProfissional: string
}

export interface ComposicaoDaEquipe {
  equipe: { id: string; nome: string }
  caps: { id: string; nome: string }
  /** Quem coordena a Equipe: as Contas ativas de Profissional de Referência do CAPS. */
  profissionaisDeReferencia: IntegranteDaEquipe[]
  matriciadores: IntegranteDaEquipe[]
  /** Matriciadores que saíram da Equipe: a Conta continua, inativada, com o motivo (US 28). */
  removidos: (IntegranteDaEquipe & { motivo: string })[]
}

const porNome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, 'pt-BR')

const integrante = (conta: Conta): IntegranteDaEquipe => ({
  contaId: conta.id,
  nome: conta.nome,
  email: conta.email,
  categoriaProfissional: conta.categoriaProfissional,
})

export const CODIGOS_DE_EQUIPE = {
  /** O CAPS já tem uma Equipe de matriciamento ativa (ADR 0006). */
  EQUIPE_ATIVA_NO_CAPS: 'EQUIPE_ATIVA_NO_CAPS',
} as const

function criar(ctx: Contexto) {
  const equipeAtivaDoCaps = (capsId: string) =>
    equipesDeMatriciamento.listar(ctx).find((equipe) => equipe.capsId === capsId && equipe.ativa)

  /** Equipe de que a Conta faz parte: a ativa do CAPS (Profissional de Referência) ou a do Matriciador. */
  const equipeDaConta = (conta: Extract<Conta, { perfil: 'PROFISSIONAL_REFERENCIA' | 'MATRICIADOR' }>) =>
    conta.perfil === 'MATRICIADOR' ? equipesDeMatriciamento.obter(ctx, conta.equipeId) : equipeAtivaDoCaps(conta.capsId)

  const semEquipe = () =>
    falha<never>(CODIGOS.NAO_ENCONTRADO, 'Este CAPS ainda não tem Equipe de matriciamento. Crie a Equipe primeiro.')

  function composicaoDa(equipe: EquipeDeMatriciamento): ComposicaoDaEquipe {
    const caps = unidades.obter(ctx, equipe.capsId)
    const todas = contas.listar(ctx)
    const ativas = todas.filter((conta) => conta.ativa)
    return {
      equipe: { id: equipe.id, nome: equipe.nome },
      caps: { id: equipe.capsId, nome: caps?.nome ?? '' },
      profissionaisDeReferencia: ativas
        .filter((conta) => conta.perfil === 'PROFISSIONAL_REFERENCIA' && conta.capsId === equipe.capsId)
        .map(integrante)
        .sort(porNome),
      matriciadores: ativas
        .filter((conta) => conta.perfil === 'MATRICIADOR' && conta.equipeId === equipe.id)
        .map(integrante)
        .sort(porNome),
      removidos: todas
        .filter((conta) => conta.perfil === 'MATRICIADOR' && conta.equipeId === equipe.id && !conta.ativa)
        .map((conta) => ({ ...integrante(conta), motivo: conta.motivoInativacao ?? '' }))
        .sort(porNome),
    }
  }

  return {
    /** Profissional de Referência e Matriciador consultam quem faz parte da Equipe, com a categoria profissional (US 29). */
    composicao(sessao: Sessao): Resultado<ComposicaoDaEquipe> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR'])
      if (!autorizacao.ok) return autorizacao
      const equipe = equipeDaConta(autorizacao.dados)
      if (!equipe) return semEquipe()
      return sucesso(composicaoDa(equipe))
    },

    /**
     * O Profissional de Referência cria a Conta de um Matriciador, com categoria profissional, já na
     * Equipe do seu CAPS (US 27). As regras de Conta (e-mail único, categoria da lista) são as de todas.
     */
    criarMatriciador(
      sessao: Sessao,
      dados: DadosDeNovaConta,
    ): Resultado<{ matriciador: IntegranteDaEquipe; senhaInicial: string }> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_REFERENCIA'])
      if (!autorizacao.ok) return autorizacao
      const equipe = equipeDaConta(autorizacao.dados)
      if (!equipe) return semEquipe()
      const cadastro = cadastrarConta(ctx, dados, { perfil: 'MATRICIADOR', equipeId: equipe.id })
      if (!cadastro.ok) return cadastro
      return sucesso({ matriciador: integrante(cadastro.dados), senhaInicial: cadastro.dados.senha })
    },

    /**
     * O Profissional de Referência remove um Matriciador da Equipe (US 28). A Conta é inativada, não
     * apagada (RN13): o que ele registrou continua com o nome dele, e ele deixa de entrar.
     */
    removerMatriciador(sessao: Sessao, contaId: string): Resultado<null> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_REFERENCIA'])
      if (!autorizacao.ok) return autorizacao
      const equipe = equipeDaConta(autorizacao.dados)
      if (!equipe) return semEquipe()
      const conta = contas.obter(ctx, contaId)
      if (!conta || conta.perfil !== 'MATRICIADOR' || !conta.ativa) {
        return falha(CODIGOS.NAO_ENCONTRADO, 'Este Matriciador não foi encontrado ou já foi removido da Equipe.')
      }
      if (conta.equipeId !== equipe.id) {
        return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: este Matriciador é de outra Equipe de matriciamento.')
      }
      inativarConta(ctx, conta, motivoDaRemocao(equipe.nome, agora(ctx)))
      return sucesso(null)
    },

    /** O Profissional de Referência cria a Equipe do seu CAPS; no máximo uma ativa por CAPS (US 25, 26). */
    criarEquipe(sessao: Sessao): Resultado<{ id: string; nome: string }> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_REFERENCIA'])
      if (!autorizacao.ok) return autorizacao
      const caps = unidades.obter(ctx, autorizacao.dados.capsId)
      if (!caps || caps.tipo !== 'CAPS') return falha(CODIGOS.NAO_ENCONTRADO, 'O CAPS desta Conta não foi encontrado.')
      const existente = equipeAtivaDoCaps(caps.id)
      if (existente) {
        return falha(
          CODIGOS_DE_EQUIPE.EQUIPE_ATIVA_NO_CAPS,
          `O ${caps.nome} já tem uma Equipe de matriciamento ativa: ${existente.nome}. Cada CAPS tem só uma.`,
        )
      }
      const equipe = { id: ctx.gerarId(), nome: `Equipe de matriciamento do ${caps.nome}`, capsId: caps.id, ativa: true }
      equipesDeMatriciamento.gravar(ctx, equipe)
      return sucesso({ id: equipe.id, nome: equipe.nome })
    },

    /** CAPS e Equipe de matriciamento da Conta da Equipe, para a tela inicial dela. */
    minhaEquipe(sessao: Sessao): Resultado<MinhaEquipe> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR'])
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const equipe = equipeDaConta(conta)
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
