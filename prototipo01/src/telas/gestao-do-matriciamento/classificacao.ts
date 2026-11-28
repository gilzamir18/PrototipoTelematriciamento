import type { ClassificacaoDaEquipe } from '@/servico/analise/area'

/** Cor de cada grau: fundo pastel e texto escuro, sempre com o nome (nunca só a cor). */
export const COR_DO_GRAU: Record<ClassificacaoDaEquipe, string> = {
  ALTA: 'bg-risco-alto text-risco-alto-foreground',
  MEDIA: 'bg-risco-medio text-risco-medio-foreground',
  BAIXA: 'bg-risco-baixo text-risco-baixo-foreground',
}

export const GRAUS_DA_EQUIPE: readonly { valor: ClassificacaoDaEquipe; rotulo: string }[] = [
  { valor: 'ALTA', rotulo: 'Alta' },
  { valor: 'MEDIA', rotulo: 'Média' },
  { valor: 'BAIXA', rotulo: 'Baixa' },
]
