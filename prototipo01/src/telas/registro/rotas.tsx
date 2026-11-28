import type { RotaDeTela } from '@/navegacao/tipos'
import { TelaRegistroDaUbs } from './TelaRegistroDaUbs'

/** O Registro do encontro do Caso pela UBS; a Equipe o preenche na tela da Reunião (`telas/reuniao`). */
export const rotas: RotaDeTela[] = [{ caminho: 'solicitacoes/:id/registro', perfis: ['PROFISSIONAL_UBS'], tela: <TelaRegistroDaUbs /> }]
