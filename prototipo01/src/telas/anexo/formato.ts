/** Formatação só de exibição dos Anexos. Nenhuma regra de negócio aqui. */

const KB = 1024
const MB = 1024 * KB

/** Bytes → `412 KB`, `1,8 MB`, `10 MB`. */
export function formatarTamanho(bytes: number): string {
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / KB)).toLocaleString('pt-BR')} KB`
  return `${(bytes / MB).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}
