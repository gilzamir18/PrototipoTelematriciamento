import type { Contexto } from './contexto'

/** Brasília não tem horário de verão desde 2019: o fuso é sempre -03:00. */
const FUSO_DE_BRASILIA_EM_MS = -3 * 60 * 60 * 1000

const DIA_EM_MS = 24 * 60 * 60 * 1000

/** Data de hoje em Brasília (`AAAA-MM-DD`), pelo relógio injetado; `diasAtras` volta no calendário. */
export function hoje(ctx: Contexto, diasAtras = 0): string {
  return new Date(ctx.relogio().getTime() + FUSO_DE_BRASILIA_EM_MS - diasAtras * DIA_EM_MS).toISOString().slice(0, 10)
}

/** `true` se `data` é uma data de calendário válida no formato `AAAA-MM-DD`. */
export function ehDataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false
  const instante = new Date(`${data}T00:00:00Z`)
  return !Number.isNaN(instante.getTime()) && instante.toISOString().slice(0, 10) === data
}

/** Idade completa, em anos, de quem nasceu em `nascimento` (`AAAA-MM-DD`), na data `referencia`. */
export function idadeEm(nascimento: string, referencia: string): number {
  const [anoN, mesN, diaN] = nascimento.split('-').map(Number)
  const [anoR, mesR, diaR] = referencia.split('-').map(Number)
  const fezAniversario = mesR > mesN || (mesR === mesN && diaR >= diaN)
  return anoR - anoN - (fezAniversario ? 0 : 1)
}

/** `AAAA-MM-DD` → `DD/MM/AAAA`. */
export function dataParaExibir(data: string): string {
  const [ano, mes, dia] = data.split('-')
  return `${dia}/${mes}/${ano}`
}
