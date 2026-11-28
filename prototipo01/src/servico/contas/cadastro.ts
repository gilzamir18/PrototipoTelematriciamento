/**
 * Regras de Conta comuns a quem cria Contas (spec #1, "Organização, Contas e visibilidade"):
 * nome obrigatório, e-mail válido e único (RN13), categoria profissional da lista fixa e senha
 * inicial de demonstração. Cada área decide só **quem** cria **qual** Perfil e com qual vínculo
 * (Administrador → Profissional da UBS e Coordenador da RAPS; Coordenador da RAPS → Profissional de
 * Referência; Profissional de Referência → Matriciador) e chama `cadastrarConta`, sem repetir as regras.
 *
 * Não é uma área (não se chama `area.ts`): é o único lugar que grava na coleção `contas`.
 */
import { SENHA_DE_DEMONSTRACAO } from './dados-demo'
import { CATEGORIAS_PROFISSIONAIS, contas, type CategoriaProfissional, type Conta } from './repositorio'
import { agora, type Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'

/** O que o formulário de nova Conta informa, igual para todos os Perfis. */
export interface DadosDeNovaConta {
  nome: string
  email: string
  categoriaProfissional: string
}

/** Perfil e vínculo da Conta (tabela "Perfil | Vínculo" da spec #1), sem os dados comuns. */
export type VinculoDaConta = Conta extends infer C
  ? C extends Conta
    ? Omit<C, 'id' | 'nome' | 'email' | 'senha' | 'categoriaProfissional' | 'ativa' | 'motivoInativacao' | 'criadaEm'>
    : never
  : never

export const CODIGOS_DE_CONTA = {
  /** Já existe uma Conta (ativa ou inativada) com o e-mail; vem com `erro.campos.email`. */
  EMAIL_EM_USO: 'EMAIL_EM_USO',
} as const

const FORMATO_DE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Valida os dados comuns e grava a Conta nova, ativa e com a senha de demonstração. */
export function cadastrarConta<V extends VinculoDaConta>(
  ctx: Contexto,
  dados: DadosDeNovaConta,
  vinculo: V,
): Resultado<Extract<Conta, { perfil: V['perfil'] }>> {
  const nome = dados.nome.trim()
  const email = dados.email.trim().toLowerCase()
  const campos: Record<string, string> = {}
  if (!nome) campos.nome = 'Informe o nome.'
  if (!email) campos.email = 'Informe o e-mail.'
  else if (!FORMATO_DE_EMAIL.test(email)) campos.email = 'Informe um e-mail válido, como nome@exemplo.org.'
  if (!(CATEGORIAS_PROFISSIONAIS as readonly string[]).includes(dados.categoriaProfissional)) {
    campos.categoriaProfissional = 'Escolha a categoria profissional da lista.'
  }
  if (Object.keys(campos).length > 0) {
    return falha(CODIGOS.CAMPOS_INVALIDOS, 'Confira os campos destacados.', campos)
  }
  if (contas.listar(ctx).some((conta) => conta.email.toLowerCase() === email)) {
    return falha(CODIGOS_DE_CONTA.EMAIL_EM_USO, 'Este e-mail já é usado por outra Conta. Use outro e-mail.', {
      email: 'Já existe uma Conta com este e-mail.',
    })
  }
  const conta = {
    id: ctx.gerarId(),
    nome,
    email,
    senha: SENHA_DE_DEMONSTRACAO,
    categoriaProfissional: dados.categoriaProfissional as CategoriaProfissional,
    ativa: true,
    criadaEm: agora(ctx),
    ...vinculo,
  } as unknown as Extract<Conta, { perfil: V['perfil'] }>
  contas.gravar(ctx, conta)
  return sucesso(conta)
}

/**
 * Inativa a Conta (RN13: nunca exclui). O que ela registrou continua citando o seu `id`, e o e-mail
 * continua ocupado. As sessões abertas deixam de valer (o `autorizar` recusa Conta inativa).
 */
export function inativarConta(ctx: Contexto, conta: Conta, motivoInativacao: string): Conta {
  const inativada = { ...conta, ativa: false, motivoInativacao }
  contas.gravar(ctx, inativada)
  return inativada
}
