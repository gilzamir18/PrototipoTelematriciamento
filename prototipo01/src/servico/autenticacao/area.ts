import { CONTAS_EM_DESTAQUE, SENHA_DE_DEMONSTRACAO } from '../contas/dados-demo'
import { contas, PERFIS, ROTULO_DO_PERFIL, type Conta, type Perfil } from '../contas/repositorio'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { unidades } from '../organizacao/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { autorizar, sessoes } from './autorizar'
import type { ContaAtual, Sessao } from './tipos'

export interface ContaDeDemonstracao {
  email: string
  nome: string
  perfil: Perfil
  perfilRotulo: string
  categoriaProfissional: string
  /** Nome da UBS ou do CAPS; nulo para Administrador do sistema e Coordenador da RAPS. */
  unidade: string | null
  ativa: boolean
  /** Uma por Perfil, mais a inativada: o painel as mostra primeiro. */
  destaque: boolean
}

export const CODIGOS_DE_AUTENTICACAO = {
  /** E-mail inexistente ou senha errada: a mensagem não revela qual dos dois. */
  CREDENCIAIS_INVALIDAS: 'CREDENCIAIS_INVALIDAS',
  CONTA_INATIVA: 'CONTA_INATIVA',
} as const

/** UBS da Conta da UBS; CAPS da Conta da Equipe (o do Matriciador vem da Equipe). */
function unidadeDaConta(ctx: Contexto, conta: Conta): ContaAtual['unidade'] {
  let unidadeId: string | undefined
  if (conta.perfil === 'PROFISSIONAL_UBS') unidadeId = conta.ubsId
  if (conta.perfil === 'PROFISSIONAL_REFERENCIA') unidadeId = conta.capsId
  if (conta.perfil === 'MATRICIADOR') unidadeId = equipesDeMatriciamento.obter(ctx, conta.equipeId)?.capsId
  const unidade = unidadeId ? unidades.obter(ctx, unidadeId) : undefined
  return unidade ? { id: unidade.id, nome: unidade.nome, tipo: unidade.tipo } : null
}

function criar(ctx: Contexto) {
  return {
    /** Login por e-mail e senha (US 1, 3, 4). */
    entrar({ email, senha }: { email: string; senha: string }): Resultado<Sessao> {
      const campos: Record<string, string> = {}
      if (!email.trim()) campos.email = 'Informe o e-mail.'
      if (!senha) campos.senha = 'Informe a senha.'
      if (Object.keys(campos).length > 0) {
        return falha(CODIGOS.CAMPOS_INVALIDOS, 'Preencha o e-mail e a senha para entrar.', campos)
      }
      const conta = contas.listar(ctx).find((c) => c.email.toLowerCase() === email.trim().toLowerCase())
      if (!conta || conta.senha !== senha) {
        return falha(
          CODIGOS_DE_AUTENTICACAO.CREDENCIAIS_INVALIDAS,
          'E-mail ou senha incorretos. Confira os dois e tente de novo.',
        )
      }
      if (!conta.ativa) {
        return falha(
          CODIGOS_DE_AUTENTICACAO.CONTA_INATIVA,
          `Esta Conta foi inativada e não pode entrar. Motivo: ${conta.motivoInativacao}`,
        )
      }
      const sessao = { id: ctx.gerarId() }
      sessoes.gravar(ctx, { id: sessao.id, contaId: conta.id, criadaEm: agora(ctx) })
      return sucesso(sessao)
    },

    /**
     * Painel "Contas de demonstração" (US 2): todas as Contas, as em destaque primeiro e as demais
     * agrupadas por Perfil, com a senha comum. Não exige sessão: aparece na tela de entrada.
     */
    contasDeDemonstracao(): Resultado<{ senha: string; contas: ContaDeDemonstracao[] }> {
      const posicao = (conta: Conta) => {
        const destaque = CONTAS_EM_DESTAQUE.indexOf(conta.id)
        return destaque === -1 ? CONTAS_EM_DESTAQUE.length + PERFIS.indexOf(conta.perfil) : destaque
      }
      const ordenadas = contas.listar(ctx).sort((a, b) => posicao(a) - posicao(b))
      return sucesso({
        senha: SENHA_DE_DEMONSTRACAO,
        contas: ordenadas.map((conta) => ({
          email: conta.email,
          nome: conta.nome,
          perfil: conta.perfil,
          perfilRotulo: ROTULO_DO_PERFIL[conta.perfil],
          categoriaProfissional: conta.categoriaProfissional,
          unidade: unidadeDaConta(ctx, conta)?.nome ?? null,
          ativa: conta.ativa,
          destaque: CONTAS_EM_DESTAQUE.includes(conta.id),
        })),
      })
    },

    /** Encerra a sessão (US 5). Sair de uma sessão que já terminou também dá certo. */
    sair(sessao: Sessao): Resultado<null> {
      sessoes.remover(ctx, sessao.id)
      return sucesso(null)
    },

    /** Identificação da Conta logada (US 13). */
    contaAtual(sessao: Sessao): Resultado<ContaAtual> {
      const autorizacao = autorizar(ctx, sessao)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      return sucesso({
        id: conta.id,
        nome: conta.nome,
        email: conta.email,
        perfil: conta.perfil,
        perfilRotulo: ROTULO_DO_PERFIL[conta.perfil],
        categoriaProfissional: conta.categoriaProfissional,
        unidade: unidadeDaConta(ctx, conta),
      })
    },
  }
}

export const area = definirArea('autenticacao', criar)

declare module '../nucleo/areas' {
  interface Areas {
    autenticacao: ReturnType<typeof criar>
  }
}
