/**
 * Envelope de toda operação do serviço: sucesso com os dados ou erro com código estável e
 * mensagem em pt-BR (spec #1, "Módulos"). As telas mostram `mensagem`; os testes comparam `codigo`.
 * Em erros de formulário, `campos` diz o que falta ou está inválido em cada campo (RNF04).
 */
export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: Erro }

export interface Erro {
  codigo: string
  mensagem: string
  /** Só em erros de validação: nome do campo → mensagem daquele campo. */
  campos?: Record<string, string>
}

export function sucesso<T>(dados: T): Resultado<T> {
  return { ok: true, dados }
}

export function falha<T = never>(codigo: string, mensagem: string, campos?: Record<string, string>): Resultado<T> {
  return campos ? { ok: false, erro: { codigo, mensagem, campos } } : { ok: false, erro: { codigo, mensagem } }
}

/**
 * Códigos comuns a todas as áreas. Cada área declara os seus próprios códigos
 * (ex.: `CREDENCIAIS_INVALIDAS` na autenticação) no seu módulo.
 */
export const CODIGOS = {
  /** Sessão inexistente, encerrada (Sair), apagada pela restauração dos dados ou de Conta inativada. */
  SESSAO_INVALIDA: 'SESSAO_INVALIDA',
  /** O Perfil ou o vínculo (UBS, eSF, CAPS, Equipe) da Conta não permite a operação. */
  SEM_PERMISSAO: 'SEM_PERMISSAO',
  /** O registro pedido não existe (ou não é visível para a Conta). */
  NAO_ENCONTRADO: 'NAO_ENCONTRADO',
  /** Formulário com campo faltando ou inválido; ver `erro.campos`. */
  CAMPOS_INVALIDOS: 'CAMPOS_INVALIDOS',
} as const
