import { MessageCircleQuestionIcon } from 'lucide-react'
import type { ReactNode, Ref } from 'react'
import type { PedidoDeInformacoesParaLeitura } from '@/servico/caso/pedido-de-informacoes'
import { formatarInstante } from '@/telas/solicitacao/formato'

/**
 * Pedidos de informações do Caso (US 67, 79): cada pergunta da Equipe e a resposta da UBS, do mais
 * antigo ao mais recente, como ficam no Caso. Serve à tela do Caso da UBS e à da Equipe. O pedido
 * ainda sem resposta mostra `semResposta` (o campo de resposta, na UBS; o aviso de espera, na Equipe).
 */
export function PedidosDeInformacoes({
  pedidos,
  nivel: Titulo = 'h2',
  semResposta,
  aviso,
  ref,
}: {
  pedidos: PedidoDeInformacoesParaLeitura[]
  nivel?: 'h2' | 'h3'
  semResposta: ReactNode
  /** Anúncio da última ação feita aqui (ex.: "Resposta enviada"). */
  aviso?: string
  ref?: Ref<HTMLElement>
}) {
  if (pedidos.length === 0 && !aviso) return null
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby="titulo-pedidos"
      className="min-w-0 space-y-3 rounded-xl border bg-card p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Titulo id="titulo-pedidos" className="flex items-center gap-2 text-lg font-bold">
        <MessageCircleQuestionIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
        Pedidos de informações
      </Titulo>
      <p role="status" className={aviso ? 'rounded-lg bg-success-soft px-3 py-2 text-sm text-success-soft-foreground' : 'sr-only'}>
        {aviso}
      </p>
      <ol className="space-y-4">
        {pedidos.map((pedido, i) => (
          <li key={pedido.perguntadoEm} className="space-y-3 border-t pt-3 first:border-t-0 first:pt-0">
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                {pedidos.length > 1 ? `Pergunta ${i + 1} da Equipe` : 'Pergunta da Equipe'}
                <span className="font-normal text-muted-foreground">
                  {' '}
                  · {pedido.perguntadoPor}, em {formatarInstante(pedido.perguntadoEm)}
                </span>
              </p>
              <p className="break-words whitespace-pre-line">{pedido.pergunta}</p>
            </div>
            {pedido.resposta ? (
              <div className="space-y-1 rounded-lg bg-muted p-3">
                <p className="text-sm font-semibold">
                  Resposta da UBS
                  <span className="font-normal text-muted-foreground">
                    {' '}
                    · {pedido.resposta.por}, em {formatarInstante(pedido.resposta.em)}
                  </span>
                </p>
                <p className="break-words whitespace-pre-line">{pedido.resposta.texto}</p>
              </div>
            ) : (
              semResposta
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
