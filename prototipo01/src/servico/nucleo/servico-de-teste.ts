/**
 * Monta o serviço para os testes (ponto de teste 1): memória, relógio fixo e IDs determinísticos.
 * Os dados de demonstração já vêm carregados, como na primeira abertura do protótipo.
 * Não é um teste (não termina em `.test.ts`): é o apoio que todas as áreas reutilizam.
 */
import { criarServico, type Servico } from '@/servico'
import { criarArmazenamentoEmMemoria, type Armazenamento } from '@/servico/armazenamento'
import type { Sessao } from '@/servico/autenticacao/tipos'
import { SENHA_DE_DEMONSTRACAO } from '@/servico/contas/dados-demo'

/** 16/04/2026, quinta-feira, 10h em Brasília. */
export const AGORA_DOS_TESTES = new Date('2026-04-16T10:00:00-03:00')

/** Senha de todas as Contas de demonstração. */
export const SENHA_DEMO = SENHA_DE_DEMONSTRACAO

interface Opcoes {
  agora?: Date
  /** Reaproveite o armazenamento para simular um recarregamento da página. */
  armazenamento?: Armazenamento
}

export function criarServicoDeTeste({ agora = AGORA_DOS_TESTES, armazenamento = criarArmazenamentoEmMemoria() }: Opcoes = {}) {
  let proximo = 1
  return criarServico({
    armazenamento,
    relogio: () => agora,
    gerarId: () => `id-${proximo++}`,
  })
}

/** Entra com uma Conta de demonstração e devolve a sessão; falha o teste se não conseguir. */
export function entrarComo(servico: Servico, email: string, senha = SENHA_DEMO): Sessao {
  const resultado = servico.autenticacao.entrar({ email, senha })
  if (!resultado.ok) throw new Error(`Não entrou como ${email}: ${resultado.erro.mensagem}`)
  return resultado.dados
}
