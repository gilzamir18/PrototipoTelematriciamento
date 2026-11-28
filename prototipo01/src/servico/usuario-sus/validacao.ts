import type { Contexto } from '../nucleo/contexto'
import { ehDataValida, hoje } from '../nucleo/datas'

/** Limites de caracteres do cadastro do Usuário do SUS. */
export const LIMITES_DO_USUARIO_SUS = { nome: 120, municipio: 80 } as const

export const MENSAGEM_CPF_CNS =
  'Informe só os três primeiros dígitos e complete com X (ex.: 703.XXX.XXX-XX ou 898 XXXX XXXX XXXX). O protótipo não guarda CPF/CNS completo.'

/**
 * CPF/CNS mascarado (US 38): três dígitos seguidos só de `X`, com 11 posições (CPF) ou 15 (CNS).
 * Aceita com ou sem pontuação e `x` minúsculo; devolve no formato de exibição, ou `undefined` se
 * não estiver mascarado (inclusive o número completo).
 */
export function mascararCpfCns(informado: string): string | undefined {
  const compacto = informado.replace(/[.\-\s]/g, '').toUpperCase()
  const prefixo = compacto.slice(0, 3)
  if (/^\d{3}X{8}$/.test(compacto)) return `${prefixo}.XXX.XXX-XX`
  if (/^\d{3}X{12}$/.test(compacto)) return `${prefixo} XXXX XXXX XXXX`
  return undefined
}

export interface DadosValidados {
  nome: string
  dataDeNascimento: string
  municipio: string
  cpfCns: string | null
}

/** Confere os dados do cadastro; devolve os dados limpos ou a mensagem de cada campo inválido. */
export function validarDadosDoUsuarioSus(
  ctx: Contexto,
  dados: { nome: string; dataDeNascimento: string; municipio: string; cpfCns?: string | null },
): { ok: true; dados: DadosValidados } | { ok: false; campos: Record<string, string> } {
  const campos: Record<string, string> = {}
  const nome = dados.nome.trim().replace(/\s+/g, ' ')
  const municipio = dados.municipio.trim().replace(/\s+/g, ' ')
  const dataDeNascimento = dados.dataDeNascimento.trim()
  const cpfCnsInformado = (dados.cpfCns ?? '').trim()
  const cpfCns = cpfCnsInformado ? mascararCpfCns(cpfCnsInformado) : null

  if (!nome) campos.nome = 'Informe o nome do Usuário do SUS.'
  else if (nome.length > LIMITES_DO_USUARIO_SUS.nome) {
    campos.nome = `O nome pode ter até ${LIMITES_DO_USUARIO_SUS.nome} caracteres.`
  }
  if (!dataDeNascimento) campos.dataDeNascimento = 'Informe a data de nascimento.'
  else if (!ehDataValida(dataDeNascimento)) campos.dataDeNascimento = 'Informe uma data de nascimento válida.'
  else if (dataDeNascimento > hoje(ctx)) campos.dataDeNascimento = 'A data de nascimento não pode estar no futuro.'
  if (!municipio) campos.municipio = 'Informe o município de residência.'
  else if (municipio.length > LIMITES_DO_USUARIO_SUS.municipio) {
    campos.municipio = `O município pode ter até ${LIMITES_DO_USUARIO_SUS.municipio} caracteres.`
  }
  if (cpfCns === undefined) campos.cpfCns = MENSAGEM_CPF_CNS

  if (Object.keys(campos).length > 0) return { ok: false, campos }
  return { ok: true, dados: { nome, dataDeNascimento, municipio, cpfCns: cpfCns ?? null } }
}
