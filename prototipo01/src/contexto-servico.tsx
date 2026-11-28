import { createContext, useContext, type ReactNode } from 'react'
import type { Servico } from '@/servico'

const ContextoServico = createContext<Servico | null>(null)

/** Disponibiliza a instância do backend simulado para as telas. */
export function ServicoProvider({ servico, children }: { servico: Servico; children: ReactNode }) {
  return <ContextoServico.Provider value={servico}>{children}</ContextoServico.Provider>
}

/** Telas e layout chamam o serviço por aqui; nunca reimplementam regra de negócio. */
export function useServico(): Servico {
  const servico = useContext(ContextoServico)
  if (!servico) throw new Error('useServico precisa de um <ServicoProvider> acima na árvore.')
  return servico
}
