import { ChartColumnIcon, GraduationCapIcon, HeadsetIcon, MessageCircleIcon, SettingsIcon } from 'lucide-react'
import type { ItemDeMenu, RotaDeTela } from '@/navegacao/tipos'
import { TelaForaDoEscopo } from './TelaForaDoEscopo'

/** Itens só de aparência, para todos os Perfis (US 143). */
const ITENS: Omit<ItemDeMenu, 'perfis'>[] = [
  { rotulo: 'Educação Permanente', para: '/educacao-permanente', icone: GraduationCapIcon, ordem: 80, grupo: 'principal' },
  { rotulo: 'Relatórios', para: '/relatorios', icone: ChartColumnIcon, ordem: 85, grupo: 'principal' },
  { rotulo: 'Configurações', para: '/configuracoes', icone: SettingsIcon, ordem: 90, grupo: 'principal' },
  { rotulo: 'Suporte', para: '/suporte', icone: HeadsetIcon, ordem: 100, grupo: 'secundario' },
  { rotulo: 'Fale conosco', para: '/fale-conosco', icone: MessageCircleIcon, ordem: 110, grupo: 'secundario' },
]

export const menu: ItemDeMenu[] = ITENS.map((item) => ({ ...item, perfis: 'todos' }))

export const rotas: RotaDeTela[] = ITENS.map((item) => ({
  caminho: item.para.slice(1),
  perfis: 'todos',
  tela: <TelaForaDoEscopo titulo={item.rotulo} />,
}))
