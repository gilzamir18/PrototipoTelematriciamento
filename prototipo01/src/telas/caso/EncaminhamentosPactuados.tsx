import { ArrowRightIcon, CalendarIcon, ListChecksIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import type { ResponsavelPeloEncaminhamento } from '@/servico/registro/area'
import { RESPONSAVEIS, rotuloDe } from '@/telas/registro/rotulos'
import { formatarData } from '@/telas/solicitacao/formato'

const COR_DO_RESPONSAVEL: Record<ResponsavelPeloEncaminhamento, string> = {
  APS: 'bg-info-soft text-info-soft-foreground',
  CAPS: 'bg-accent text-accent-foreground',
  COMPARTILHADA: 'bg-success-soft text-success-soft-foreground',
}

/**
 * Cartão "Encaminhamentos pactuados" na tela do Caso (UBS, Equipe e Coordenador da RAPS; US 70, 71,
 * 137). Aparece quando o Caso já possui Registro do encontro encerrado na Reunião, destacando cada
 * Encaminhamento pactuado com responsável, ação e prazo.
 */
export function EncaminhamentosPactuados({
  casoId,
  nivel: Titulo = 'h2',
  mostrarLinkDaReuniao = false,
}: {
  casoId: string
  /** `h2` nas telas da UBS e do Coordenador; `h3` na Gestão do matriciamento, onde o Caso é um `h2`. */
  nivel?: 'h2' | 'h3'
  /** Para a Equipe, oferece acesso direto à Reunião onde está o Registro completo. */
  mostrarLinkDaReuniao?: boolean
}) {
  const { sessao } = useSessaoAutenticada()
  const resultado = useServico().registro.registroDoCaso(sessao, casoId)
  if (!resultado.ok || !resultado.dados) return null
  const registro = resultado.dados
  if (registro.situacaoDoCaso !== 'ENCERRADO') return null
  const itens = registro.secoes.encaminhamentos.itens
  if (itens.length === 0) return null
  const idDoTitulo = `titulo-encaminhamentos-${casoId}`

  return (
    <section aria-labelledby={idDoTitulo} className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <Titulo id={idDoTitulo} className="flex items-center gap-2 text-lg font-bold">
            <ListChecksIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
            Encaminhamentos pactuados
          </Titulo>
          <p className="text-sm text-muted-foreground">
            Ações pactuadas na Reunião de matriciamento, com responsável e prazo.
          </p>
        </div>
        {mostrarLinkDaReuniao && registro.daEquipeDaReuniao && (
          <Button asChild variant="outline" size="sm">
            <Link to={`/agenda/${registro.reuniaoId}`}>
              Ver Registro na Reunião
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>

      <ol className="space-y-2">
        {itens.map((item, posicao) => (
          <li key={posicao} className="space-y-2 rounded-lg bg-muted p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge className={`h-auto text-sm whitespace-normal ${item.responsavel ? COR_DO_RESPONSAVEL[item.responsavel] : 'bg-secondary text-secondary-foreground'}`}>
                Responsável: {rotuloDe(RESPONSAVEIS, item.responsavel)}
              </Badge>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                <CalendarIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                Prazo: {formatarData(item.prazo)}
              </span>
            </div>
            <p className="break-words">{item.acao}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
