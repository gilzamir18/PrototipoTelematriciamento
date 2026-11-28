/**
 * Cadastros de Regiões e Unidades de Saúde pelo Administrador do sistema (US 14, 15, 18, 20).
 * Fazem parte da área `organizacao` (`servico.organizacao.*`): ver `area.ts`.
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { contas } from '../contas/repositorio'
import { agora, type Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { regioes, ROTULO_DO_TIPO_DE_CAPS, unidades, type Regiao, type TipoDeCaps, type UnidadeDeSaude } from './repositorio'

/** O que o Administrador do sistema informa ao cadastrar ou alterar uma Região. */
export interface DadosDaRegiao {
  nome: string
}

/**
 * O que o Administrador do sistema informa ao cadastrar ou alterar uma UBS ou um CAPS. Os campos de
 * escolha chegam como texto (vazio = não escolhido) e o serviço confere os valores.
 */
export interface DadosDaUnidadeDeSaude {
  nome: string
  /** `UBS` ou `CAPS`. */
  tipo: string
  /** Só nos CAPS: `GERAL`, `AD` ou `I`. */
  tipoCaps?: string
  regiaoId: string
}

/** Região na tela de cadastro (US 14). */
export interface RegiaoCadastrada {
  id: string
  nome: string
  ativa: boolean
  /** Quantas UBS e CAPS ativos a Região tem. */
  unidadesAtivas: number
  ultimaAlteracao: UltimaAlteracao | null
}

/** UBS ou CAPS na tela de cadastro (US 15). */
export interface UnidadeDeSaudeCadastrada {
  id: string
  nome: string
  tipo: UnidadeDeSaude['tipo']
  /** Só nos CAPS. */
  tipoCaps: TipoDeCaps | null
  /** "UBS", "CAPS Geral", "CAPS AD" ou "CAPS i". */
  tipoRotulo: string
  regiao: { id: string; nome: string; ativa: boolean }
  ativa: boolean
  ultimaAlteracao: UltimaAlteracao | null
}

/** Quem alterou por último e quando (RNF06); nulo nos registros dos dados de demonstração. */
export interface UltimaAlteracao {
  por: string
  em: string
}

export const CODIGOS_DE_ORGANIZACAO = {
  /** Região ou Unidade de Saúde que já estava inativa. */
  JA_INATIVA: 'JA_INATIVA',
  /** Toda Unidade de Saúde ativa pertence a uma Região ativa (RN01). */
  REGIAO_COM_UNIDADES_ATIVAS: 'REGIAO_COM_UNIDADES_ATIVAS',
} as const

const REGIAO_NAO_ENCONTRADA = falha<never>(CODIGOS.NAO_ENCONTRADO, 'Região não encontrada.')
const UNIDADE_NAO_ENCONTRADA = falha<never>(CODIGOS.NAO_ENCONTRADO, 'Unidade de Saúde não encontrada.')

const TAMANHO_MAXIMO_DO_NOME = 80

const ROTULO_DO_CAMPO: Record<string, string> = {
  nome: 'Nome',
  tipo: 'Tipo',
  tipoCaps: 'Tipo de CAPS',
  regiaoId: 'Região',
}

/** Nomes iguais ignorando caixa, acentos e espaços nas pontas. */
function mesmoNome(a: string, b: string): boolean {
  return a.trim().localeCompare(b.trim(), 'pt-BR', { sensitivity: 'base' }) === 0
}

function erroDoNome(nome: string, seVazio: string): string | undefined {
  if (!nome) return seVazio
  if (nome.length > TAMANHO_MAXIMO_DO_NOME) return `O nome pode ter até ${TAMANHO_MAXIMO_DO_NOME} caracteres.`
  return undefined
}

/** Erro de formulário que diz quais campos conferir (RNF04); cada campo traz a sua mensagem. */
function camposInvalidos(campos: Record<string, string>): Resultado<never> {
  const rotulos = Object.keys(campos).map((campo) => ROTULO_DO_CAMPO[campo] ?? campo)
  const lista = rotulos.length === 1 ? rotulos[0] : `${rotulos.slice(0, -1).join(', ')} e ${rotulos.at(-1)}`
  return falha(CODIGOS.CAMPOS_INVALIDOS, `Confira ${rotulos.length === 1 ? 'o campo' : 'os campos'} ${lista}.`, campos)
}

export function criarCadastros(ctx: Contexto) {
  const ultimaAlteracao = ({ alteradaEm, alteradaPor }: Regiao | UnidadeDeSaude): UltimaAlteracao | null =>
    alteradaEm && alteradaPor ? { por: contas.obter(ctx, alteradaPor)?.nome ?? '—', em: alteradaEm } : null

  const regiaoCadastrada = (regiao: Regiao): RegiaoCadastrada => ({
    id: regiao.id,
    nome: regiao.nome,
    ativa: regiao.ativa,
    unidadesAtivas: unidades.listar(ctx).filter((u) => u.ativa && u.regiaoId === regiao.id).length,
    ultimaAlteracao: ultimaAlteracao(regiao),
  })

  const unidadeCadastrada = (unidade: UnidadeDeSaude): UnidadeDeSaudeCadastrada => {
    const regiao = regioes.obter(ctx, unidade.regiaoId)
    return {
      id: unidade.id,
      nome: unidade.nome,
      tipo: unidade.tipo,
      tipoCaps: unidade.tipo === 'CAPS' ? unidade.tipoCaps : null,
      tipoRotulo: unidade.tipo === 'CAPS' ? ROTULO_DO_TIPO_DE_CAPS[unidade.tipoCaps] : 'UBS',
      regiao: { id: unidade.regiaoId, nome: regiao?.nome ?? '—', ativa: regiao?.ativa ?? false },
      ativa: unidade.ativa,
      ultimaAlteracao: ultimaAlteracao(unidade),
    }
  }

  /** Nome obrigatório, curto e único entre as Regiões (`idAtual` é a que está sendo alterada). */
  const validarRegiao = (nome: string, idAtual?: string) => {
    const repetida = regioes.listar(ctx).find((r) => r.id !== idAtual && mesmoNome(r.nome, nome))
    const erro =
      erroDoNome(nome, 'Informe o nome da Região.') ??
      (repetida ? `Já existe uma Região com o nome "${repetida.nome}".` : undefined)
    return erro ? camposInvalidos({ nome: erro }) : undefined
  }

  /**
   * Confere os campos da UBS ou do CAPS. `atual` é a Unidade de Saúde que está sendo alterada: ela
   * não conta como nome repetido e pode continuar na Região em que já está, mesmo inativa.
   */
  const validarUnidade = (
    entrada: DadosDaUnidadeDeSaude,
    atual?: UnidadeDeSaude,
  ): Resultado<Pick<UnidadeDeSaude, 'nome' | 'regiaoId'> & ({ tipo: 'UBS' } | { tipo: 'CAPS'; tipoCaps: TipoDeCaps })> => {
    const campos: Record<string, string> = {}
    const nome = entrada.nome.trim()
    const repetida = unidades.listar(ctx).find((u) => u.id !== atual?.id && mesmoNome(u.nome, nome))
    const erroNome =
      erroDoNome(nome, 'Informe o nome da Unidade de Saúde.') ??
      (repetida ? `Já existe uma Unidade de Saúde com o nome "${repetida.nome}".` : undefined)
    if (erroNome) campos.nome = erroNome
    if (entrada.tipo !== 'UBS' && entrada.tipo !== 'CAPS') campos.tipo = 'Escolha o tipo: UBS ou CAPS.'
    else if (atual && entrada.tipo !== atual.tipo) {
      campos.tipo = 'O tipo não muda depois do cadastro. Inative esta Unidade de Saúde e cadastre outra.'
    }
    const tipoCaps = entrada.tipoCaps ?? ''
    if (entrada.tipo === 'CAPS' && !Object.hasOwn(ROTULO_DO_TIPO_DE_CAPS, tipoCaps)) {
      campos.tipoCaps = 'Escolha o tipo de CAPS: Geral, AD ou i.'
    }
    const regiao = regioes.obter(ctx, entrada.regiaoId)
    if (!entrada.regiaoId) campos.regiaoId = 'Escolha a Região.'
    else if (!regiao) campos.regiaoId = 'Escolha uma Região cadastrada.'
    else if (!regiao.ativa && regiao.id !== atual?.regiaoId) {
      campos.regiaoId = 'A Região escolhida está inativa. Escolha uma Região ativa.'
    }
    if (Object.keys(campos).length > 0) return camposInvalidos(campos)
    const base = { nome, regiaoId: entrada.regiaoId }
    return sucesso(
      entrada.tipo === 'CAPS' ? { ...base, tipo: 'CAPS', tipoCaps: tipoCaps as TipoDeCaps } : { ...base, tipo: 'UBS' },
    )
  }

  /** Carimbo de alteração (RNF06): quem e quando. */
  const carimbo = (contaId: string) => ({ alteradaEm: agora(ctx), alteradaPor: contaId })

  return {
    /** Consultar Regiões (US 14), ativas e inativas (RN13). Só o Administrador do sistema. */
    listarRegioes(sessao: Sessao): Resultado<RegiaoCadastrada[]> {
      const autorizacao = autorizar(ctx, sessao, ['ADMINISTRADOR'])
      if (!autorizacao.ok) return autorizacao
      return sucesso(regioes.listar(ctx).map(regiaoCadastrada))
    },

    /** Cadastrar Região (US 14). */
    cadastrarRegiao(sessao: Sessao, entrada: DadosDaRegiao): Resultado<RegiaoCadastrada> {
      const autorizacao = autorizar(ctx, sessao, ['ADMINISTRADOR'])
      if (!autorizacao.ok) return autorizacao
      const nome = entrada.nome.trim()
      const invalidos = validarRegiao(nome)
      if (invalidos) return invalidos
      const regiao: Regiao = { id: ctx.gerarId(), nome, ativa: true, ...carimbo(autorizacao.dados.id) }
      regioes.gravar(ctx, regiao)
      return sucesso(regiaoCadastrada(regiao))
    },

    /** Alterar Região (US 14). */
    alterarRegiao(sessao: Sessao, id: string, entrada: DadosDaRegiao): Resultado<RegiaoCadastrada> {
      const autorizacao = autorizar(ctx, sessao, ['ADMINISTRADOR'])
      if (!autorizacao.ok) return autorizacao
      const atual = regioes.obter(ctx, id)
      if (!atual) return REGIAO_NAO_ENCONTRADA
      const nome = entrada.nome.trim()
      const invalidos = validarRegiao(nome, id)
      if (invalidos) return invalidos
      const regiao: Regiao = { ...atual, nome, ...carimbo(autorizacao.dados.id) }
      regioes.gravar(ctx, regiao)
      return sucesso(regiaoCadastrada(regiao))
    },

    /** Inativar Região (US 14). Nunca exclui (RN13); exige que as suas Unidades de Saúde estejam inativas. */
    inativarRegiao(sessao: Sessao, id: string): Resultado<RegiaoCadastrada> {
      const autorizacao = autorizar(ctx, sessao, ['ADMINISTRADOR'])
      if (!autorizacao.ok) return autorizacao
      const atual = regioes.obter(ctx, id)
      if (!atual) return REGIAO_NAO_ENCONTRADA
      if (!atual.ativa) return falha(CODIGOS_DE_ORGANIZACAO.JA_INATIVA, 'Esta Região já está inativa.')
      const { unidadesAtivas } = regiaoCadastrada(atual)
      if (unidadesAtivas > 0) {
        const quantas = unidadesAtivas === 1 ? '1 Unidade de Saúde ativa' : `${unidadesAtivas} Unidades de Saúde ativas`
        return falha(
          CODIGOS_DE_ORGANIZACAO.REGIAO_COM_UNIDADES_ATIVAS,
          `${atual.nome} ainda tem ${quantas}. Inative ou mude de Região essas Unidades de Saúde antes de inativar a Região.`,
        )
      }
      const regiao: Regiao = { ...atual, ativa: false, ...carimbo(autorizacao.dados.id) }
      regioes.gravar(ctx, regiao)
      return sucesso(regiaoCadastrada(regiao))
    },

    /** Consultar Unidades de Saúde (US 15), ativas e inativas (RN13). Só o Administrador do sistema. */
    listarUnidadesDeSaude(sessao: Sessao): Resultado<UnidadeDeSaudeCadastrada[]> {
      const autorizacao = autorizar(ctx, sessao, ['ADMINISTRADOR'])
      if (!autorizacao.ok) return autorizacao
      return sucesso(unidades.listar(ctx).map(unidadeCadastrada))
    },

    /** Cadastrar UBS ou CAPS vinculado a uma Região (US 15, RN01). */
    cadastrarUnidadeDeSaude(sessao: Sessao, entrada: DadosDaUnidadeDeSaude): Resultado<UnidadeDeSaudeCadastrada> {
      const autorizacao = autorizar(ctx, sessao, ['ADMINISTRADOR'])
      if (!autorizacao.ok) return autorizacao
      const validos = validarUnidade(entrada)
      if (!validos.ok) return validos
      const unidade: UnidadeDeSaude = { id: ctx.gerarId(), ...validos.dados, ativa: true, ...carimbo(autorizacao.dados.id) }
      unidades.gravar(ctx, unidade)
      return sucesso(unidadeCadastrada(unidade))
    },

    /** Alterar UBS ou CAPS (US 15): nome, Região e tipo de CAPS. UBS continua UBS, e CAPS continua CAPS. */
    alterarUnidadeDeSaude(
      sessao: Sessao,
      id: string,
      entrada: DadosDaUnidadeDeSaude,
    ): Resultado<UnidadeDeSaudeCadastrada> {
      const autorizacao = autorizar(ctx, sessao, ['ADMINISTRADOR'])
      if (!autorizacao.ok) return autorizacao
      const atual = unidades.obter(ctx, id)
      if (!atual) return UNIDADE_NAO_ENCONTRADA
      const validos = validarUnidade(entrada, atual)
      if (!validos.ok) return validos
      const unidade: UnidadeDeSaude = { id, ...validos.dados, ativa: atual.ativa, ...carimbo(autorizacao.dados.id) }
      unidades.gravar(ctx, unidade)
      return sucesso(unidadeCadastrada(unidade))
    },

    /** Inativar UBS ou CAPS (US 15). Nunca exclui (RN13): Contas, Equipes e Casos continuam citando-a. */
    inativarUnidadeDeSaude(sessao: Sessao, id: string): Resultado<UnidadeDeSaudeCadastrada> {
      const autorizacao = autorizar(ctx, sessao, ['ADMINISTRADOR'])
      if (!autorizacao.ok) return autorizacao
      const atual = unidades.obter(ctx, id)
      if (!atual) return UNIDADE_NAO_ENCONTRADA
      if (!atual.ativa) return falha(CODIGOS_DE_ORGANIZACAO.JA_INATIVA, 'Esta Unidade de Saúde já está inativa.')
      const unidade: UnidadeDeSaude = { ...atual, ativa: false, ...carimbo(autorizacao.dados.id) }
      unidades.gravar(ctx, unidade)
      return sucesso(unidadeCadastrada(unidade))
    },
  }
}
