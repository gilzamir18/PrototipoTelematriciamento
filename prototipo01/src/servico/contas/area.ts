import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { definirArea } from '../nucleo/areas'
import type { Contexto } from '../nucleo/contexto'
import { equipesDeSaudeDaFamilia, regioes, unidades } from '../organizacao/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { alterarConta, cadastrarConta, camposInvalidos, inativarConta, type VinculoDaConta } from './cadastro'
import {
  CATEGORIAS_PROFISSIONAIS,
  contas,
  PERFIS,
  ROTULO_DO_PERFIL,
  type CategoriaProfissional,
  type Conta,
  type Perfil,
} from './repositorio'

/**
 * Quem cria (e mantém) cada Perfil nesta área (tabela "Perfil | Vínculo | Quem cria" da spec #1).
 * O Matriciador é criado pelo Profissional de Referência na área `equipe` (US 27, 28).
 */
const QUEM_CRIA = {
  PROFISSIONAL_UBS: 'ADMINISTRADOR',
  COORDENADOR_RAPS: 'ADMINISTRADOR',
  PROFISSIONAL_REFERENCIA: 'COORDENADOR_RAPS',
} as const satisfies Partial<Record<Perfil, Perfil>>

type PerfilMantido = keyof typeof QUEM_CRIA
type ContaMantida = Extract<Conta, { perfil: PerfilMantido }>
const GESTORES = ['ADMINISTRADOR', 'COORDENADOR_RAPS'] as const
type Gestor = Extract<Conta, { perfil: (typeof GESTORES)[number] }>

/**
 * O que o formulário de Conta envia. O vínculo exigido depende do Perfil: UBS e eSF
 * (Profissional da UBS) ou CAPS (Profissional de Referência). Os outros campos de vínculo são ignorados.
 */
export interface CamposDaConta {
  perfil: Perfil | ''
  nome: string
  email: string
  categoriaProfissional: string
  ubsId?: string
  esfId?: string
  capsId?: string
}

/** Uma Conta como aparece para quem a mantém (sem a senha). */
export interface ContaGerenciada {
  id: string
  nome: string
  email: string
  perfil: Perfil
  perfilRotulo: string
  categoriaProfissional: CategoriaProfissional
  /** "UBS Centro · eSF Buriti" ou "CAPS Geral Norte"; nulo para o Coordenador da RAPS. */
  vinculo: string | null
  ubsId?: string
  esfId?: string
  capsId?: string
  ativa: boolean
  motivoInativacao?: string
}

/** Listas de escolha do formulário de Conta, conforme o que a Conta logada pode cadastrar. */
export interface OpcoesDoFormulario {
  perfis: { perfil: Perfil; rotulo: string }[]
  categorias: CategoriaProfissional[]
  /** UBS ativas com as suas eSF (só para quem cadastra Profissional da UBS). */
  ubs: { id: string; nome: string; regiao: string; esf: { id: string; nome: string }[] }[]
  /** CAPS ativos (só para quem cadastra Profissional de Referência). */
  caps: { id: string; nome: string; regiao: string }[]
}

/** Limite do motivo da inativação de uma Conta (US 17, 18, 22). */
export const LIMITE_DO_MOTIVO_DA_INATIVACAO = 200

export const CODIGOS_DE_CONTAS = {
  /** Alterar ou inativar uma Conta que já está inativada. */
  CONTA_INATIVA: 'CONTA_INATIVA',
} as const

const mantidoNestaArea = (perfil: Perfil): perfil is PerfilMantido => perfil in QUEM_CRIA

function semPermissaoParaOPerfil<T>(perfil: Perfil): Resultado<T> {
  if (perfil === 'ADMINISTRADOR') {
    return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: Contas de Administrador do sistema não são cadastradas no protótipo.')
  }
  if (perfil === 'MATRICIADOR') {
    return falha(
      CODIGOS.SEM_PERMISSAO,
      'Sem permissão: Contas de Matriciador são mantidas pelo Profissional de Referência, na Equipe de matriciamento.',
    )
  }
  return falha(
    CODIGOS.SEM_PERMISSAO,
    `Sem permissão: Contas de ${ROTULO_DO_PERFIL[perfil]} são mantidas pelo ${ROTULO_DO_PERFIL[QUEM_CRIA[perfil]]}.`,
  )
}

function descreverVinculo(ctx: Contexto, conta: Conta): string | null {
  if (conta.perfil === 'PROFISSIONAL_UBS') {
    const ubs = unidades.obter(ctx, conta.ubsId)
    const esf = equipesDeSaudeDaFamilia.obter(ctx, conta.esfId)
    return `${ubs?.nome ?? 'UBS não encontrada'} · ${esf?.nome ?? 'eSF não encontrada'}`
  }
  if (conta.perfil === 'PROFISSIONAL_REFERENCIA') return unidades.obter(ctx, conta.capsId)?.nome ?? 'CAPS não encontrado'
  return null
}

function paraGerenciada(ctx: Contexto, conta: Conta): ContaGerenciada {
  return {
    id: conta.id,
    nome: conta.nome,
    email: conta.email,
    perfil: conta.perfil,
    perfilRotulo: ROTULO_DO_PERFIL[conta.perfil],
    categoriaProfissional: conta.categoriaProfissional,
    vinculo: descreverVinculo(ctx, conta),
    ...(conta.perfil === 'PROFISSIONAL_UBS' ? { ubsId: conta.ubsId, esfId: conta.esfId } : {}),
    ...(conta.perfil === 'PROFISSIONAL_REFERENCIA' ? { capsId: conta.capsId } : {}),
    ativa: conta.ativa,
    ...(conta.motivoInativacao ? { motivoInativacao: conta.motivoInativacao } : {}),
  }
}

/** Confere o vínculo que o Perfil exige e devolve-o com os erros de cada campo. */
function conferirVinculo(
  ctx: Contexto,
  perfil: PerfilMantido,
  entrada: CamposDaConta,
): { vinculo: Extract<VinculoDaConta, { perfil: PerfilMantido }>; campos: Record<string, string> } {
  const campos: Record<string, string> = {}
  if (perfil === 'PROFISSIONAL_UBS') {
    const ubsId = entrada.ubsId ?? ''
    const esfId = entrada.esfId ?? ''
    const ubs = ubsId ? unidades.obter(ctx, ubsId) : undefined
    const esf = esfId ? equipesDeSaudeDaFamilia.obter(ctx, esfId) : undefined
    if (!ubsId) campos.ubsId = 'Escolha a UBS.'
    else if (!ubs || ubs.tipo !== 'UBS' || !ubs.ativa) campos.ubsId = 'Escolha uma UBS ativa da lista.'
    if (!esfId) campos.esfId = 'Escolha a eSF.'
    else if (!esf || esf.ubsId !== ubsId) campos.esfId = 'Escolha uma eSF da UBS escolhida.'
    return { vinculo: { perfil, ubsId, esfId }, campos }
  }
  if (perfil === 'PROFISSIONAL_REFERENCIA') {
    const capsId = entrada.capsId ?? ''
    const caps = capsId ? unidades.obter(ctx, capsId) : undefined
    if (!capsId) campos.capsId = 'Escolha o CAPS.'
    else if (!caps || caps.tipo !== 'CAPS' || !caps.ativa) campos.capsId = 'Escolha um CAPS ativo da lista.'
    return { vinculo: { perfil, capsId }, campos }
  }
  return { vinculo: { perfil }, campos }
}

function criar(ctx: Contexto) {
  /** Confere sessão, Perfil de gestor e que o gestor mantém a Conta pedida. */
  function contaMantida(sessao: Sessao, contaId: string): Resultado<{ gestor: Gestor; conta: ContaMantida }> {
    const autorizacao = autorizar(ctx, sessao, GESTORES)
    if (!autorizacao.ok) return autorizacao
    const gestor = autorizacao.dados
    const conta = contas.obter(ctx, contaId)
    if (!conta) return falha(CODIGOS.NAO_ENCONTRADO, 'Conta não encontrada.')
    if (!mantidoNestaArea(conta.perfil) || QUEM_CRIA[conta.perfil] !== gestor.perfil) {
      return semPermissaoParaOPerfil(conta.perfil)
    }
    return sucesso({ gestor, conta: conta as ContaMantida })
  }

  return {
    /** Perfis, categorias profissionais e Unidades de Saúde para o formulário de Conta. */
    opcoesDoFormulario(sessao: Sessao): Resultado<OpcoesDoFormulario> {
      const autorizacao = autorizar(ctx, sessao, GESTORES)
      if (!autorizacao.ok) return autorizacao
      const gestor = autorizacao.dados
      const perfis = PERFIS.filter((perfil) => mantidoNestaArea(perfil) && QUEM_CRIA[perfil] === gestor.perfil)
      const nomeDaRegiao = (regiaoId: string) => regioes.obter(ctx, regiaoId)?.nome ?? ''
      const ativas = unidades.listar(ctx).filter((unidade) => unidade.ativa)
      const esfs = equipesDeSaudeDaFamilia.listar(ctx)
      return sucesso({
        perfis: perfis.map((perfil) => ({ perfil, rotulo: ROTULO_DO_PERFIL[perfil] })),
        categorias: [...CATEGORIAS_PROFISSIONAIS],
        ubs: perfis.includes('PROFISSIONAL_UBS')
          ? ativas
              .filter((unidade) => unidade.tipo === 'UBS')
              .map((ubs) => ({
                id: ubs.id,
                nome: ubs.nome,
                regiao: nomeDaRegiao(ubs.regiaoId),
                esf: esfs.filter((esf) => esf.ubsId === ubs.id).map(({ id, nome }) => ({ id, nome })),
              }))
          : [],
        caps: perfis.includes('PROFISSIONAL_REFERENCIA')
          ? ativas
              .filter((unidade) => unidade.tipo === 'CAPS')
              .map((caps) => ({ id: caps.id, nome: caps.nome, regiao: nomeDaRegiao(caps.regiaoId) }))
          : [],
      })
    },

    /**
     * Contas que a Conta logada mantém (US 16, 17, 21, 22): Administrador do sistema → Profissionais
     * da UBS e Coordenadores da RAPS; Coordenador da RAPS → Profissionais de Referência. Por Perfil e nome.
     */
    listar(sessao: Sessao): Resultado<ContaGerenciada[]> {
      const autorizacao = autorizar(ctx, sessao, GESTORES)
      if (!autorizacao.ok) return autorizacao
      const gestor = autorizacao.dados
      return sucesso(
        contas
          .listar(ctx)
          .filter((conta) => mantidoNestaArea(conta.perfil) && QUEM_CRIA[conta.perfil] === gestor.perfil)
          .sort((a, b) => PERFIS.indexOf(a.perfil) - PERFIS.indexOf(b.perfil) || a.nome.localeCompare(b.nome, 'pt-BR'))
          .map((conta) => paraGerenciada(ctx, conta)),
      )
    },

    /**
     * Cadastra uma Conta conforme quem cria cada Perfil (US 16, 17, 21). As regras comuns (e-mail
     * único, US 19; categoria da lista) são as de `cadastrarConta`. Nasce ativa, com a senha de demonstração.
     */
    cadastrar(sessao: Sessao, entrada: CamposDaConta): Resultado<ContaGerenciada> {
      const autorizacao = autorizar(ctx, sessao, GESTORES)
      if (!autorizacao.ok) return autorizacao
      const gestor = autorizacao.dados
      const perfil = entrada.perfil
      if (!perfil || !PERFIS.includes(perfil)) return camposInvalidos({ perfil: 'Escolha o Perfil.' })
      if (!mantidoNestaArea(perfil) || QUEM_CRIA[perfil] !== gestor.perfil) return semPermissaoParaOPerfil(perfil)

      const { vinculo, campos } = conferirVinculo(ctx, perfil, entrada)
      const cadastro = cadastrarConta(ctx, entrada, vinculo, { por: gestor.id, camposDoVinculo: campos })
      if (!cadastro.ok) return cadastro
      return sucesso(paraGerenciada(ctx, cadastro.dados))
    },

    /**
     * Altera nome, e-mail, categoria profissional e vínculo de uma Conta mantida pela Conta logada
     * (US 17, 22). O Perfil não muda: o `perfil` da entrada é ignorado.
     */
    alterar(sessao: Sessao, contaId: string, entrada: CamposDaConta): Resultado<ContaGerenciada> {
      const mantida = contaMantida(sessao, contaId)
      if (!mantida.ok) return mantida
      const { gestor, conta } = mantida.dados
      if (!conta.ativa) return falha(CODIGOS_DE_CONTAS.CONTA_INATIVA, 'Esta Conta está inativada e não pode ser alterada.')

      const { vinculo, campos } = conferirVinculo(ctx, conta.perfil, entrada)
      const alteracao = alterarConta(ctx, conta, entrada, vinculo, { por: gestor.id, camposDoVinculo: campos })
      if (!alteracao.ok) return alteracao
      return sucesso(paraGerenciada(ctx, alteracao.dados))
    },

    /**
     * Inativa uma Conta mantida pela Conta logada (US 17, 18, 22; RN13): ela deixa de entrar e
     * as sessões abertas dela terminam, mas nada é excluído. O motivo aparece a quem tentar entrar.
     */
    inativar(sessao: Sessao, contaId: string, { motivo }: { motivo: string }): Resultado<ContaGerenciada> {
      const mantida = contaMantida(sessao, contaId)
      if (!mantida.ok) return mantida
      const { gestor, conta } = mantida.dados
      if (!conta.ativa) return falha(CODIGOS_DE_CONTAS.CONTA_INATIVA, 'Esta Conta já está inativada.')
      if (!motivo.trim()) return camposInvalidos({ motivo: 'Informe o motivo da inativação.' })
      if (motivo.trim().length > LIMITE_DO_MOTIVO_DA_INATIVACAO) {
        return camposInvalidos({ motivo: `O motivo pode ter até ${LIMITE_DO_MOTIVO_DA_INATIVACAO} caracteres.` })
      }
      return sucesso(paraGerenciada(ctx, inativarConta(ctx, conta, motivo.trim(), { por: gestor.id })))
    },
  }
}

export const area = definirArea('contas', criar)

declare module '../nucleo/areas' {
  interface Areas {
    contas: ReturnType<typeof criar>
  }
}
