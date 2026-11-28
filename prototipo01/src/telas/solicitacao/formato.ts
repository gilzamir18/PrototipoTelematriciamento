/** Formatação só de exibição (datas e números em pt-BR). Nenhuma regra de negócio aqui. */

/** `AAAA-MM-DD` → `DD/MM/AAAA`. */
export function formatarData(data: string | null): string {
  if (!data) return '—'
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}

const INSTANTE = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** Instante ISO → `16/04/2026 às 10:00` (Brasília). */
export function formatarInstante(iso: string): string {
  return INSTANTE.format(new Date(iso)).replace(', ', ' às ')
}

const HORA = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })

/** Instante ISO → `10:00` (Brasília). */
export function formatarHora(iso: string): string {
  return HORA.format(new Date(iso))
}

/** `0/1.000 caracteres`. */
export function contadorDeCaracteres(usados: number, limite: number): string {
  return `${usados.toLocaleString('pt-BR')}/${limite.toLocaleString('pt-BR')} caracteres`
}
