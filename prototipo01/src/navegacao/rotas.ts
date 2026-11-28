import type { Perfil } from '@/servico'
import { permite, type ItemDeMenu, type ModuloDeTelas, type RotaDeTela } from './tipos'

// Cada área de telas declara as suas rotas e itens de menu em `src/telas/<area>/rotas.tsx`.
const modulos = Object.values(import.meta.glob<ModuloDeTelas>('../telas/*/rotas.tsx', { eager: true }))

export const rotasDasTelas: RotaDeTela[] = modulos.flatMap((modulo) => modulo.rotas ?? [])

const itensDoMenu: ItemDeMenu[] = modulos
  .flatMap((modulo) => modulo.menu ?? [])
  .sort((a, b) => a.ordem - b.ordem)

/** Menu do Perfil (US 7), já ordenado. */
export function menuDoPerfil(perfil: Perfil, grupo: ItemDeMenu['grupo']): ItemDeMenu[] {
  return itensDoMenu.filter((item) => item.grupo === grupo && permite(item.perfis, perfil))
}
