import { Undo2Icon } from 'lucide-react'
import type { CasoParaLeitura } from '@/servico/caso/area'
import { formatarInstante } from '@/telas/solicitacao/formato'

/**
 * As orientações escritas da Equipe no Caso devolvido (US 68, 80), com quem devolveu e quando.
 * Serve à tela do Caso da UBS e à da Equipe.
 */
export function OrientacoesDaDevolucao({
  devolucao,
  nivel: Titulo = 'h2',
}: {
  devolucao: NonNullable<CasoParaLeitura['devolucao']>
  /** `h2` na tela do Caso da UBS; `h3` na Gestão do matriciamento, onde o Caso é um `h2`. */
  nivel?: 'h2' | 'h3'
}) {
  return (
    <section
      aria-labelledby="titulo-orientacoes"
      className="space-y-2 rounded-xl bg-info-soft p-4 text-info-soft-foreground"
    >
      <Titulo id="titulo-orientacoes" className="flex items-center gap-2 text-lg font-bold">
        <Undo2Icon aria-hidden="true" className="size-5 shrink-0" />
        Orientações da Equipe
      </Titulo>
      <p className="break-words whitespace-pre-line">{devolucao.orientacoes}</p>
      <p className="text-sm">
        Caso devolvido à UBS por {devolucao.por} em {formatarInstante(devolucao.em)}.
      </p>
    </section>
  )
}
