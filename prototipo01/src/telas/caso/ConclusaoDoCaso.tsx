import { CircleCheckIcon } from 'lucide-react'
import type { CasoParaLeitura } from '@/servico/caso/area'
import { formatarInstante } from '@/telas/solicitacao/formato'

/**
 * Faixa de confirmação exibida quando um Caso em Acompanhamento foi concluído pelo Profissional de
 * Referência (US 136, 137; RF24), distinta da Devolução (`OrientacoesDaDevolucao`). Serve às telas
 * da UBS, da Equipe e do Coordenador da RAPS.
 */
export function ConclusaoDoCaso({
  conclusao,
  nivel: Titulo = 'h2',
}: {
  conclusao: NonNullable<CasoParaLeitura['conclusao']>
  /** `h2` nas telas da UBS e do Coordenador; `h3` na Gestão do matriciamento, onde o Caso é um `h2`. */
  nivel?: 'h2' | 'h3'
}) {
  return (
    <section
      aria-labelledby="titulo-conclusao-do-caso"
      className="space-y-1 rounded-xl bg-success-soft p-4 text-success-soft-foreground"
    >
      <Titulo id="titulo-conclusao-do-caso" className="flex items-center gap-2 text-lg font-bold">
        <CircleCheckIcon aria-hidden="true" className="size-5 shrink-0" />
        Caso concluído
      </Titulo>
      <p className="text-sm">
        Caso concluído por {conclusao.por} em {formatarInstante(conclusao.em)}. O Caso, o Registro do encontro e o PTS
        são só para leitura.
      </p>
    </section>
  )
}
