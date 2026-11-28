/**
 * Como o Usuário do SUS aparece fora do cadastro (spec #1, "Organização, Contas e visibilidade";
 * US 39): por iniciais e idade, como "A.S.P. (42 anos)".
 */
import { idadeEm } from '../nucleo/datas'
import type { UsuarioSus } from './repositorio'

/** Partículas que não entram nas iniciais: "Maria da Silva Santos" → "M.S.S.". */
const PARTICULAS = new Set(['da', 'das', 'de', 'do', 'dos', 'e'])

/** "Raimunda Costa Barros", nascida em 09/04/1971, em 16/04/2026 → "R.C.B. (55 anos)". */
export function iniciaisEIdade(usuario: Pick<UsuarioSus, 'nome' | 'dataDeNascimento'>, hoje: string): string {
  const iniciais = usuario.nome
    .split(/\s+/)
    .filter((parte) => parte && !PARTICULAS.has(parte.toLowerCase()))
    .map((parte) => `${parte[0].toUpperCase()}.`)
    .join('')
  const idade = idadeEm(usuario.dataDeNascimento, hoje)
  return `${iniciais} (${idade} ${idade === 1 ? 'ano' : 'anos'})`
}
