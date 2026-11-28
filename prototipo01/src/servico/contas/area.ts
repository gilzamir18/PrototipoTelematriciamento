import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { equipesDeSaudeDaFamilia, regioes, unidades } from '../organizacao/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { SENHA_DE_DEMONSTRACAO } from './dados-demo'
import {
  CATEGORIAS_PROFISSIONAIS,
  contas,
  PERFIS,
  ROTULO_DO_PERFIL,
  type CategoriaProfissional,
  type Conta,
  type Perfil,
} from './repositorio'

/** Perfis cujas Contas são cadastradas na plataforma. */
type PerfilCadastravel = Exclude<Perfil, 'ADMINISTRADOR'>

/** Quem cria (e mantém) cada Perfil (tabela "Perfil | Vínculo | Quem cria" da spec #1). */
const QUEM_CRIA: Record<PerfilCadastravel, Perfil> = {
  PROFISSIONAL_UBS: 'ADMINISTRADOR',
  COORDENADOR_RAPS: 'ADMINISTRADOR',
  PROFISSIONAL_REFERENCIA: 'COORDENADOR_RAPS',
  MATRICIADOR: 'PROFISSIONAL_REFERENCIA',
}

type Gestor = Extract<Conta, { perfil: 'ADMINISTRADOR' | 'COORDENADOR_RAPS' | 'PROFISSIONAL_REFERENCIA' }>
const GESTORES = ['ADMINISTRADOR', 'COORDENADOR_RAPS', 'PROFISSIONAL_REFERENCIA'] as const

/**
 * O que os formulários de Conta enviam. O vínculo exigido depende do Perfil: UBS e eSF
 * (Profissional da UBS), CAPS (Profissional de Referência) ou Equipe (Matriciador). Os demais
 * campos de vínculo são ignorados.
 */
export interface CamposDaConta {
  perfil: Perfil | ''
  nome: string
  email: string
  categoriaProfissional: string
  ubsId?: string
  esfId?: string
  capsId?: string
  /** Matriciador: se omitida, é a Equipe ativa do CAPS de quem cadastra. */
  equipeId?: string
}

/** Uma Conta como aparece para quem a mantém. */
export interface ContaGerenciada {
  id: string
  nome: string
  email: string
  perfil: Perfil
  perfilRotulo: string
  categoriaProfissional: CategoriaProfissional
  /** "UBS Centro · eSF Buriti", "CAPS Geral Norte" ou o nome da Equipe; nulo para o Coordenador da RAPS. */
  vinculo: string | null
  ubsId?: string
  esfId?: string
  capsId?: string
  equipeId?: string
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

export const CODIGOS_DE_CONTAS = {
  /** Alterar ou inativar uma Conta que já está inativada. */
  CONTA_INATIVA: 'CONTA_INATIVA',
} as const

const ROTULO_DO_CAMPO: Record<string, string> = {
  perfil: 'Perfil',
  nome: 'Nome',
  email: 'E-mail',
  categoriaProfissional: 'Categoria profissional',
  ubsId: 'UBS',
  esfId: 'eSF',
  capsId: 'CAPS',
  equipeId: 'Equipe de matriciamento',
  motivo: 'Motivo da inativação',
}

const FORMATO_DE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function camposInvalidos<T>(campos: Record<string, string>, acao: string): Resultado<T> {
  const lista = Object.keys(campos).map((campo) => ROTULO_DO_CAMPO[campo] ?? campo)
  return falha(CODIGOS.CAMPOS_INVALIDOS, `Não foi possível ${acao}. Revise: ${lista.join(', ')}.`, campos)
}

function semPermissaoParaOPerfil<T>(perfil: Perfil): Resultado<T> {
  if (perfil === 'ADMINISTRADOR') {
    return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: Contas de Administrador do sistema não são cadastradas no protótipo.')
  }
  return falha(
    CODIGOS.SEM_PERMISSAO,
    `Sem permissão: Contas de ${ROTULO_DO_PERFIL[perfil]} são mantidas pelo ${ROTULO_DO_PERFIL[QUEM_CRIA[perfil]]}.`,
  )
}

/** Equipe ativa do CAPS do Profissional de Referência. */
function equipeDoGestor(ctx: Contexto, gestor: Gestor) {
  if (gestor.perfil !== 'PROFISSIONAL_REFERENCIA') return undefined
  return equipesDeMatriciamento.listar(ctx).find((equipe) => equipe.capsId === gestor.capsId && equipe.ativa)
}

/** O gestor mantém a Conta: o Perfil dela é dos que ele cria e, no Matriciador, a Equipe é a do CAPS dele. */
function mantem(ctx: Contexto, gestor: Gestor, conta: Conta): boolean {
  if (conta.perfil === 'ADMINISTRADOR' || QUEM_CRIA[conta.perfil] !== gestor.perfil) return false
  if (conta.perfil !== 'MATRICIADOR') return true
  const equipe = equipesDeMatriciamento.obter(ctx, conta.equipeId)
  return gestor.perfil === 'PROFISSIONAL_REFERENCIA' && equipe?.capsId === gestor.capsId
}

function descreverVinculo(ctx: Contexto, conta: Conta): string | null {
  switch (conta.perfil) {
    case 'PROFISSIONAL_UBS': {
      const ubs = unidades.obter(ctx, conta.ubsId)
      const esf = equipesDeSaudeDaFamilia.obter(ctx, conta.esfId)
      return `${ubs?.nome ?? 'UBS não encontrada'} · ${esf?.nome ?? 'eSF não encontrada'}`
    }
    case 'PROFISSIONAL_REFERENCIA':
      return unidades.obter(ctx, conta.capsId)?.nome ?? 'CAPS não encontrado'
    case 'MATRICIADOR':
      return equipesDeMatriciamento.obter(ctx, conta.equipeId)?.nome ?? 'Equipe não encontrada'
    default:
      return null
  }
}

function paraGerenciada(ctx: Contexto, conta: Conta): ContaGerenciada {
  const { senha: _senha, criadaEm: _criadaEm, criadaPor: _criadaPor, alteradaEm: _alteradaEm, alteradaPor: _alteradaPor, ...visivel } = conta
  return { ...visivel, perfilRotulo: ROTULO_DO_PERFIL[conta.perfil], vinculo: descreverVinculo(ctx, conta) }
}

/** Campos de vínculo gravados na Conta, conforme o Perfil. */
type Vinculo = Partial<Record<'ubsId' | 'esfId' | 'capsId' | 'equipeId', string>>

/**
 * Valida os campos da Conta e o vínculo que o Perfil exige. `contaId` é a Conta alterada,
 * para o e-mail dela não contar como repetido.
 */
function validar(
  ctx: Contexto,
  gestor: Gestor,
  perfil: PerfilCadastravel,
  entrada: CamposDaConta,
  contaId?: string,
): { campos: Record<string, string>; vinculo: Vinculo; semPermissao?: boolean } {
  const campos: Record<string, string> = {}
  const nome = entrada.nome.trim()
  const email = entrada.email.trim().toLowerCase()
  if (!nome) campos.nome = 'Informe o nome.'
  if (!email) campos.email = 'Informe o e-mail.'
  else if (!FORMATO_DE_EMAIL.test(email)) campos.email = 'Informe um e-mail válido, como nome@exemplo.org.'
  else if (contas.listar(ctx).some((conta) => conta.id !== contaId && conta.email.toLowerCase() === email)) {
    campos.email = 'Já existe uma Conta com este e-mail. Use outro e-mail.'
  }
  if (!entrada.categoriaProfissional) campos.categoriaProfissional = 'Escolha a categoria profissional.'
  else if (!(CATEGORIAS_PROFISSIONAIS as readonly string[]).includes(entrada.categoriaProfissional)) {
    campos.categoriaProfissional = 'Escolha uma categoria profissional da lista.'
  }

  let vinculo: Vinculo = {}
  if (perfil === 'PROFISSIONAL_UBS') {
    const ubs = entrada.ubsId ? unidades.obter(ctx, entrada.ubsId) : undefined
    const esf = entrada.esfId ? equipesDeSaudeDaFamilia.obter(ctx, entrada.esfId) : undefined
    if (!entrada.ubsId) campos.ubsId = 'Escolha a UBS.'
    else if (!ubs || ubs.tipo !== 'UBS' || !ubs.ativa) campos.ubsId = 'Escolha uma UBS ativa da lista.'
    if (!entrada.esfId) campos.esfId = 'Escolha a eSF.'
    else if (!esf || esf.ubsId !== entrada.ubsId) campos.esfId = 'Escolha uma eSF da UBS escolhida.'
    vinculo = { ubsId: entrada.ubsId ?? '', esfId: entrada.esfId ?? '' }
  }
  if (perfil === 'PROFISSIONAL_REFERENCIA') {
    const caps = entrada.capsId ? unidades.obter(ctx, entrada.capsId) : undefined
    if (!entrada.capsId) campos.capsId = 'Escolha o CAPS.'
    else if (!caps || caps.tipo !== 'CAPS' || !caps.ativa) campos.capsId = 'Escolha um CAPS ativo da lista.'
    vinculo = { capsId: entrada.capsId ?? '' }
  }
  if (perfil === 'MATRICIADOR') {
    const propria = equipeDoGestor(ctx, gestor)
    const equipeId = entrada.equipeId || propria?.id
    if (!equipeId) {
      campos.equipeId = 'Crie a Equipe de matriciamento do seu CAPS antes de cadastrar Matriciadores.'
    } else if (equipeId !== propria?.id) {
      return { campos, vinculo, semPermissao: true }
    }
    vinculo = { equipeId: equipeId ?? '' }
  }
  return { campos, vinculo }
}

function criar(ctx: Contexto) {
  /** Confere sessão, Perfil de gestor e que o gestor mantém a Conta pedida. */
  function contaMantida(sessao: Sessao, contaId: string): Resultado<{ gestor: Gestor; conta: Conta }> {
    const autorizacao = autorizar(ctx, sessao, GESTORES)
    if (!autorizacao.ok) return autorizacao
    const gestor = autorizacao.dados
    const conta = contas.obter(ctx, contaId)
    if (!conta) return falha(CODIGOS.NAO_ENCONTRADO, 'Conta não encontrada.')
    if (!mantem(ctx, gestor, conta)) return semPermissaoParaOPerfil(conta.perfil)
    return sucesso({ gestor, conta })
  }

  return {
    /** Perfis, categorias profissionais e Unidades de Saúde para o formulário de Conta. */
    opcoesDoFormulario(sessao: Sessao): Resultado<OpcoesDoFormulario> {
      const autorizacao = autorizar(ctx, sessao, GESTORES)
      if (!autorizacao.ok) return autorizacao
      const gestor = autorizacao.dados
      const perfis = PERFIS.filter((perfil) => perfil !== 'ADMINISTRADOR' && QUEM_CRIA[perfil] === gestor.perfil)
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
     * da UBS e Coordenadores da RAPS; Coordenador da RAPS → Profissionais de Referência;
     * Profissional de Referência → Matriciadores da Equipe do seu CAPS. Por Perfil e nome.
     */
    listar(sessao: Sessao): Resultado<ContaGerenciada[]> {
      const autorizacao = autorizar(ctx, sessao, GESTORES)
      if (!autorizacao.ok) return autorizacao
      const gestor = autorizacao.dados
      return sucesso(
        contas
          .listar(ctx)
          .filter((conta) => mantem(ctx, gestor, conta))
          .sort((a, b) => PERFIS.indexOf(a.perfil) - PERFIS.indexOf(b.perfil) || a.nome.localeCompare(b.nome, 'pt-BR'))
          .map((conta) => paraGerenciada(ctx, conta)),
      )
    },

    /**
     * Cadastra uma Conta conforme quem cria cada Perfil (US 16, 17, 21; US 27 para o Matriciador).
     * E-mail único (US 19). A Conta nasce ativa, com a senha de demonstração.
     */
    cadastrar(sessao: Sessao, entrada: CamposDaConta): Resultado<ContaGerenciada> {
      const autorizacao = autorizar(ctx, sessao, GESTORES)
      if (!autorizacao.ok) return autorizacao
      const gestor = autorizacao.dados
      const perfil = entrada.perfil
      if (!perfil || !PERFIS.includes(perfil)) return camposInvalidos({ perfil: 'Escolha o Perfil.' }, 'cadastrar a Conta')
      if (perfil === 'ADMINISTRADOR' || QUEM_CRIA[perfil] !== gestor.perfil) return semPermissaoParaOPerfil(perfil)

      const { campos, vinculo, semPermissao } = validar(ctx, gestor, perfil, entrada)
      if (semPermissao) return semPermissaoParaOPerfil(perfil)
      if (Object.keys(campos).length > 0) return camposInvalidos(campos, 'cadastrar a Conta')

      const conta = {
        id: ctx.gerarId(),
        perfil,
        nome: entrada.nome.trim(),
        email: entrada.email.trim().toLowerCase(),
        senha: SENHA_DE_DEMONSTRACAO,
        categoriaProfissional: entrada.categoriaProfissional as CategoriaProfissional,
        ativa: true,
        criadaEm: agora(ctx),
        criadaPor: gestor.id,
        ...vinculo,
      } as Conta
      contas.gravar(ctx, conta)
      return sucesso(paraGerenciada(ctx, conta))
    },

    /**
     * Altera nome, e-mail, categoria profissional e vínculo de uma Conta mantida pela Conta logada
     * (US 17, 22). O Perfil não muda: o `perfil` da entrada é ignorado.
     */
    alterar(sessao: Sessao, contaId: string, entrada: CamposDaConta): Resultado<ContaGerenciada> {
      const mantida = contaMantida(sessao, contaId)
      if (!mantida.ok) return mantida
      const { gestor, conta } = mantida.dados
      if (conta.perfil === 'ADMINISTRADOR') return semPermissaoParaOPerfil(conta.perfil)
      if (!conta.ativa) return falha(CODIGOS_DE_CONTAS.CONTA_INATIVA, 'Esta Conta está inativada e não pode ser alterada.')

      const { campos, vinculo, semPermissao } = validar(ctx, gestor, conta.perfil, entrada, conta.id)
      if (semPermissao) return semPermissaoParaOPerfil(conta.perfil)
      if (Object.keys(campos).length > 0) return camposInvalidos(campos, 'salvar as alterações')

      const alterada = {
        ...conta,
        nome: entrada.nome.trim(),
        email: entrada.email.trim().toLowerCase(),
        categoriaProfissional: entrada.categoriaProfissional as CategoriaProfissional,
        ...vinculo,
        alteradaEm: agora(ctx),
        alteradaPor: gestor.id,
      } as Conta
      contas.gravar(ctx, alterada)
      return sucesso(paraGerenciada(ctx, alterada))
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
      if (!motivo.trim()) return camposInvalidos({ motivo: 'Informe o motivo da inativação.' }, 'inativar a Conta')

      const inativada: Conta = {
        ...conta,
        ativa: false,
        motivoInativacao: motivo.trim(),
        alteradaEm: agora(ctx),
        alteradaPor: gestor.id,
      }
      contas.gravar(ctx, inativada)
      return sucesso(paraGerenciada(ctx, inativada))
    },
  }
}

export const area = definirArea('contas', criar)

declare module '../nucleo/areas' {
  interface Areas {
    contas: ReturnType<typeof criar>
  }
}
