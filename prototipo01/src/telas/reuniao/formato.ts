/** Formatação só de exibição da Reunião. Nenhuma regra de negócio aqui. */
import type { Modalidade } from '@/servico/reuniao/area'

export const ROTULO_DA_MODALIDADE: Record<Modalidade, string> = {
  PRESENCIAL: 'Presencial',
  REMOTO: 'Remoto (telematriciamento)',
}

const DIA_DA_SEMANA = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' })

/** `2026-04-20` → `20/04/2026 (segunda-feira)`. */
export function dataComDiaDaSemana(data: string): string {
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano} (${DIA_DA_SEMANA.format(new Date(`${data}T12:00:00Z`))})`
}

/** "60 minutos", "1 minuto". */
export function minutos(total: number): string {
  return `${total} ${total === 1 ? 'minuto' : 'minutos'}`
}
