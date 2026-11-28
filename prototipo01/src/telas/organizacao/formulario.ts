import { useEffect, useRef } from 'react'
import type { Erro } from '@/servico'

/** Atributos de acessibilidade de um campo com erro (lido como "inválido", com a mensagem). */
export function atributosDoCampo(idDoErro: string, mensagem?: string) {
  return mensagem ? { 'aria-invalid': true as const, 'aria-describedby': idDoErro } : {}
}

/**
 * Depois de um erro de validação, leva o foco ao primeiro campo com problema, na ordem do formulário.
 * `idDoCampo` diz qual elemento recebe o foco para cada campo do serviço.
 */
export function useFocoNoPrimeiroErro(erro: Erro | null, idDoCampo: Record<string, string>) {
  const ordem = useRef(idDoCampo)
  useEffect(() => {
    if (!erro?.campos) return
    const primeiro = Object.keys(ordem.current).find((campo) => erro.campos?.[campo])
    if (primeiro) document.getElementById(ordem.current[primeiro])?.focus()
  }, [erro])
}
