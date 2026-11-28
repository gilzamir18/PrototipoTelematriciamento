import { Badge } from '@/components/ui/badge'
import type { EstadoDoCaso, MotivoDaConclusao } from '@/servico/caso/maquina-de-estados'

/** Fundo pastel e texto escuro por estado; o rótulo vem sempre escrito, nunca só a cor. */
const COR_DO_ESTADO: Record<EstadoDoCaso, string> = {
  RASCUNHO: 'bg-secondary text-secondary-foreground border-border',
  ENVIADO: 'bg-info-soft text-info-soft-foreground',
  EM_ANALISE: 'bg-info-soft text-info-soft-foreground',
  AGUARDANDO_INFORMACOES: 'bg-warning-soft text-warning-soft-foreground',
  REUNIAO_AGENDADA: 'bg-success-soft text-success-soft-foreground',
  EM_ACOMPANHAMENTO: 'bg-success-soft text-success-soft-foreground',
  CONCLUIDO: 'bg-muted text-muted-foreground border-border',
}

/** O estado do Caso em linguagem simples (US 65), como o serviço o rotula. Só exibição. */
export function EtiquetaDoEstado({
  estado,
  motivoDaConclusao,
  rotulo,
}: {
  estado: EstadoDoCaso
  motivoDaConclusao?: MotivoDaConclusao | null
  rotulo: string
}) {
  const devolvido = estado === 'CONCLUIDO' && motivoDaConclusao === 'DEVOLVIDO'
  return (
    <Badge
      className={`h-auto text-sm whitespace-normal ${devolvido ? 'bg-warning-soft text-warning-soft-foreground' : COR_DO_ESTADO[estado]}`}
    >
      {rotulo}
    </Badge>
  )
}
