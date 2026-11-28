/**
 * Horários da Reunião: a data (`AAAA-MM-DD`) e os horários (`HH:MM`) ficam em Brasília, como o
 * usuário os digita; aqui eles viram minutos e instantes para comparar com o relógio do serviço.
 */
import { ehDataValida } from '../nucleo/datas'

/** `true` se `hora` é `HH:MM` de 00:00 a 23:59. */
export function ehHoraValida(hora: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora)
}

/** `14:30` → 870. */
export function emMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}

/** 870 → `14:30`. Passa de 24:00 se o total passar do dia (ex.: `24:30`). */
export function comoHora(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`
}

/** `HH:MM` somado a `minutos`. */
export function somarMinutos(hora: string, minutos: number): string {
  return comoHora(emMinutos(hora) + minutos)
}

/** O instante (ms) de `data` às `hora`, em Brasília (sempre -03:00). */
export function instante(data: string, hora: string): number {
  return new Date(`${data}T${hora}:00-03:00`).getTime()
}

/** `true` se `data` e `hora` são válidas e formam um momento posterior a `agora`. */
export function ehFuturo(data: string, hora: string, agora: Date): boolean {
  return ehDataValida(data) && ehHoraValida(hora) && instante(data, hora) > agora.getTime()
}
