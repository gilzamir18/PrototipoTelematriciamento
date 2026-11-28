import { ArrowRightIcon, ClipboardCheckIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { formatarInstante } from '@/telas/solicitacao/formato'

/**
 * Cartão de acesso ao PTS dentro da tela do Caso (UBS, Equipe ou Coordenador da RAPS; US 23, 131,
 * 132, 137). Aparece quando o Caso já tem PTS ou está em `EM_ACOMPANHAMENTO` para uma Conta que
 * pode construí-lo.
 */
export function CartaoPtsNoCaso({ casoId, nivel: Titulo = 'h2' }: { casoId: string; nivel?: 'h2' | 'h3' }) {
  const { sessao } = useSessaoAutenticada()
  const resultado = useServico().pts.ptsDoCaso(sessao, casoId)
  if (!resultado.ok) return null
  const pts = resultado.dados
  if (!pts.existe && !pts.editavel) return null

  const corDaSituacao =
    pts.situacao === 'DEFINITIVO'
      ? 'bg-success-soft text-success-soft-foreground'
      : pts.situacao === 'RASCUNHO'
        ? 'bg-warning-soft text-warning-soft-foreground'
        : 'bg-info-soft text-info-soft-foreground'

  const rotuloDaEtiqueta = pts.existe ? pts.rotuloDaSituacao : pts.optouPorPtsNoEncontro ? 'A preencher' : 'Não iniciado'
  const rotuloDoBotao = !pts.existe ? 'Construir PTS' : pts.editavel ? 'Editar PTS' : 'Ler PTS'
  const destaque = pts.editavel && pts.situacao !== 'DEFINITIVO'

  return (
    <section aria-labelledby={`titulo-pts-no-caso-${casoId}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
      <div className="min-w-0 space-y-1">
        <Titulo id={`titulo-pts-no-caso-${casoId}`} className="flex flex-wrap items-center gap-2 text-lg font-bold">
          <ClipboardCheckIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
          Projeto Terapêutico Singular (PTS)
          <Badge className={`h-auto text-sm whitespace-normal ${corDaSituacao}`}>{rotuloDaEtiqueta}</Badge>
        </Titulo>
        <p className="text-sm">
          {!pts.existe
            ? pts.optouPorPtsNoEncontro
              ? 'Na Reunião, optou-se por construir o PTS para este Caso.'
              : 'O Caso está Em acompanhamento e ainda não tem PTS.'
            : pts.editavel
              ? `PTS em ${pts.situacao === 'RASCUNHO' ? 'rascunho' : 'versão definitiva'}.`
              : pts.motivoSomenteLeitura}
        </p>
        {pts.ultimaAlteracao && (
          <p className="text-sm text-muted-foreground">
            Última alteração: {pts.ultimaAlteracao.por}, em {formatarInstante(pts.ultimaAlteracao.em)}
          </p>
        )}
      </div>
      <Button asChild variant={destaque ? 'default' : 'outline'}>
        <Link to={`/pts/${casoId}`}>
          {rotuloDoBotao}
          <ArrowRightIcon aria-hidden="true" />
        </Link>
      </Button>
    </section>
  )
}
