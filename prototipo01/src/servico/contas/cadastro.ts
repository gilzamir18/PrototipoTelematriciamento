/**
 * Regras de Conta comuns a quem cria Contas (spec #1, "Organização, Contas e visibilidade"):
 * nome obrigatório, e-mail válido e único (RN13), categoria profissional da lista fixa e senha
 * inicial de demonstração. Cada área decide só **quem** cria **qual** Perfil e com qual vínculo
 * (Administrador → Profissional da UBS e Coordenador da RAPS, na área `contas`; Coordenador da RAPS →
 * Profissional de Referência, na área `contas`; Profissional de Referência → Matriciador, na área
 * `equipe`) e chama estas funções, sem repetir as regras.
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
    ? Omit<
        C,
        | 'id'
        | 'nome'
        | 'email'
        | 'senha'
        | 'categoriaProfissional'
        | 'ativa'
        | 'motivoInativacao'
        | 'criadaEm'
        | 'criadaPor'
        | 'alteradaEm'
        | 'alteradaPor'
      >
    : never
  : never

export const CODIGOS_DE_CONTA = {
  /** Já existe uma Conta (ativa ou inativada) com o e-mail; vem com `erro.campos.email`. */
  EMAIL_EM_USO: 'EMAIL_EM_USO',
} as const

interface Opcoes {
  /** Conta logada que cadastra ou altera (carimbo de RNF06). */
  por?: string
  /**
   * Erros de vínculo já conferidos pela área (`ubsId`, `capsId`…), para a mensagem dizer de uma vez
   * todos os campos com problema (RNF04).
   */
  camposDoVinculo?: Record<string, string>
}

/** Nome de cada campo na mensagem geral ("Confira os campos destacados: Nome, E-mail."). */
const ROTULO_DO_CAMPO: Record<string, string> = {
  perfil: 'Perfil',
  nome: 'Nome',
  email: 'E-mail',
  categoriaProfissional: 'Categoria profissional',
  ubsId: 'UBS',
  esfId: 'eSF',
  capsId: 'CAPS',
  motivo: 'Motivo da inativação',
}

const FORMATO_DE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** `CAMPOS_INVALIDOS` com a lista dos campos na mensagem e o texto de cada um em `campos`. */
export function camposInvalidos<T = never>(campos: Record<string, string>): Resultado<T> {
  const nomes = Object.keys(campos).map((campo) => ROTULO_DO_CAMPO[campo] ?? campo)
  return falha(CODIGOS.CAMPOS_INVALIDOS, `Confira os campos destacados: ${nomes.join(', ')}.`, campos)
}

/**
 * Confere os dados comuns e devolve-os normalizados (nome sem espaços nas pontas, e-mail em
 * minúsculas). `contaId` é a Conta alterada: o e-mail dela não conta como repetido.
 */
function conferirDados(
  ctx: Contexto,
  dados: DadosDeNovaConta,
  camposDoVinculo: Record<string, string>,
  contaId?: string,
): Resultado<{ nome: string; email: string; categoriaProfissional: CategoriaProfissional }> {
  const nome = dados.nome.trim()
  const email = dados.email.trim().toLowerCase()
  const campos: Record<string, string> = {}
  if (!nome) campos.nome = 'Informe o nome.'
  if (!email) campos.email = 'Informe o e-mail.'
  else if (!FORMATO_DE_EMAIL.test(email)) campos.email = 'Informe um e-mail válido, como nome@exemplo.org.'
  if (!(CATEGORIAS_PROFISSIONAIS as readonly string[]).includes(dados.categoriaProfissional)) {
    campos.categoriaProfissional = 'Escolha a categoria profissional da lista.'
  }
  Object.assign(campos, camposDoVinculo)
  if (Object.keys(campos).length > 0) return camposInvalidos(campos)
  if (contas.listar(ctx).some((conta) => conta.id !== contaId && conta.email.toLowerCase() === email)) {
    return falha(CODIGOS_DE_CONTA.EMAIL_EM_USO, 'Este e-mail já é usado por outra Conta. Use outro e-mail.', {
      email: 'Já existe uma Conta com este e-mail.',
    })
  }
  return sucesso({ nome, email, categoriaProfissional: dados.categoriaProfissional as CategoriaProfissional })
}

/** Valida os dados comuns e grava a Conta nova, ativa e com a senha de demonstração. */
export function cadastrarConta<V extends VinculoDaConta>(
  ctx: Contexto,
  dados: DadosDeNovaConta,
  vinculo: V,
  { por, camposDoVinculo = {} }: Opcoes = {},
): Resultado<Extract<Conta, { perfil: V['perfil'] }>> {
  const conferidos = conferirDados(ctx, dados, camposDoVinculo)
  if (!conferidos.ok) return conferidos
  const conta = {
    id: ctx.gerarId(),
    ...conferidos.dados,
    senha: SENHA_DE_DEMONSTRACAO,
    ativa: true,
    criadaEm: agora(ctx),
    ...(por ? { criadaPor: por } : {}),
    ...vinculo,
  } as unknown as Extract<Conta, { perfil: V['perfil'] }>
  contas.gravar(ctx, conta)
  return sucesso(conta)
}

/**
 * Altera nome, e-mail, categoria profissional e vínculo, com as mesmas regras do cadastro.
 * O Perfil não muda: o vínculo tem de ser do Perfil da Conta.
 */
export function alterarConta<C extends Conta>(
  ctx: Contexto,
  conta: C,
  dados: DadosDeNovaConta,
  vinculo: Extract<VinculoDaConta, { perfil: C['perfil'] }>,
  { por, camposDoVinculo = {} }: Opcoes = {},
): Resultado<C> {
  const conferidos = conferirDados(ctx, dados, camposDoVinculo, conta.id)
  if (!conferidos.ok) return conferidos
  const alterada = {
    ...conta,
    ...conferidos.dados,
    ...vinculo,
    alteradaEm: agora(ctx),
    ...(por ? { alteradaPor: por } : {}),
  }
  contas.gravar(ctx, alterada)
  return sucesso(alterada)
}

/**
 * Inativa a Conta (RN13: nunca exclui). O que ela registrou continua citando o seu `id`, e o e-mail
 * continua ocupado. As sessões abertas deixam de valer (o `autorizar` recusa Conta inativa).
 */
export function inativarConta<C extends Conta>(ctx: Contexto, conta: C, motivoInativacao: string, { por }: Opcoes = {}): C {
  const inativada = { ...conta, ativa: false, motivoInativacao, alteradaEm: agora(ctx), ...(por ? { alteradaPor: por } : {}) }
  contas.gravar(ctx, inativada)
  return inativada
}
