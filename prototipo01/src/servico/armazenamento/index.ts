/**
 * Adaptador de armazenamento do serviço (ADR 0003).
 * Produção: `localStorage`. Testes: memória. Os valores trafegam como JSON.
 */
export interface Armazenamento {
  ler<T>(chave: string): T | undefined
  gravar<T>(chave: string, valor: T): void
  remover(chave: string): void
  /** Apaga tudo o que este armazenamento guardou (restauração dos dados de demonstração). */
  limpar(): void
}

export function criarArmazenamentoEmMemoria(): Armazenamento {
  const dados = new Map<string, string>()
  return {
    ler: (chave) => {
      const bruto = dados.get(chave)
      return bruto === undefined ? undefined : JSON.parse(bruto)
    },
    gravar: (chave, valor) => void dados.set(chave, JSON.stringify(valor)),
    remover: (chave) => void dados.delete(chave),
    limpar: () => dados.clear(),
  }
}

export function criarArmazenamentoLocal(prefixo = 'telematriciamento:'): Armazenamento {
  return {
    ler: (chave) => {
      const bruto = localStorage.getItem(prefixo + chave)
      return bruto === null ? undefined : JSON.parse(bruto)
    },
    gravar: (chave, valor) => localStorage.setItem(prefixo + chave, JSON.stringify(valor)),
    remover: (chave) => localStorage.removeItem(prefixo + chave),
    limpar: () => {
      const chaves = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
      for (const chave of chaves) if (chave?.startsWith(prefixo)) localStorage.removeItem(chave)
    },
  }
}
