import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useServico } from '@/contexto-servico'
import type { Armazenamento, ContaAtual, Resultado, Sessao } from '@/servico'

interface ValorDaSessao {
  sessao: Sessao | null
  /** Identificação da Conta logada, conferida pelo serviço a cada renderização. */
  conta: ContaAtual | null
  entrar(email: string, senha: string): Resultado<Sessao>
  sair(): void
  /**
   * Esquece a sessão deste navegador sem chamar o serviço (ex.: depois de restaurar os dados),
   * deixando um aviso para a tela de entrada.
   */
  esquecer(aviso?: string): void
  /** Aviso para a tela de entrada; some no próximo login. */
  aviso: string | null
}

const ContextoSessao = createContext<ValorDaSessao | null>(null)

/** Chave, no armazenamento, da sessão deste navegador: sobrevive ao F5 (US 11). */
const CHAVE = 'sessao-do-navegador'

export function SessaoProvider({ armazenamento, children }: { armazenamento: Armazenamento; children: ReactNode }) {
  const servico = useServico()
  const [sessao, setSessao] = useState<Sessao | null>(() => armazenamento.ler<Sessao>(CHAVE) ?? null)
  const resultado = sessao ? servico.autenticacao.contaAtual(sessao) : null
  const conta = resultado?.ok ? resultado.dados : null
  const [aviso, setAviso] = useState<string | null>(null)

  const esquecer = useCallback(
    (novoAviso?: string) => {
      armazenamento.remover(CHAVE)
      setSessao(null)
      setAviso(novoAviso ?? null)
    },
    [armazenamento],
  )

  const valor: ValorDaSessao = {
    sessao: conta ? sessao : null,
    conta,
    entrar(email, senha) {
      const tentativa = servico.autenticacao.entrar({ email, senha })
      if (tentativa.ok) {
        armazenamento.gravar(CHAVE, tentativa.dados)
        setSessao(tentativa.dados)
        setAviso(null)
      }
      return tentativa
    },
    sair() {
      if (sessao) servico.autenticacao.sair(sessao)
      esquecer()
    },
    esquecer,
    aviso,
  }

  return <ContextoSessao.Provider value={valor}>{children}</ContextoSessao.Provider>
}

export function useSessao(): ValorDaSessao {
  const valor = useContext(ContextoSessao)
  if (!valor) throw new Error('useSessao precisa de um <SessaoProvider> acima na árvore.')
  return valor
}

/** Nas telas atrás do login: a sessão e a Conta existem (a área autenticada garante). */
export function useSessaoAutenticada(): { sessao: Sessao; conta: ContaAtual } {
  const { sessao, conta } = useSessao()
  if (!sessao || !conta) throw new Error('useSessaoAutenticada só pode ser usado atrás do login.')
  return { sessao, conta }
}
