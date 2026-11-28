import { BellIcon, CheckCheckIcon, CheckIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import type { NotificacaoParaLeitura } from '@/servico/notificacoes/area'
import { formatarInstante } from '@/telas/solicitacao/formato'

function rotuloDoContador(naoLidas: number): string {
  if (naoLidas === 0) return 'Notificações: nenhuma não lida'
  if (naoLidas === 1) return 'Notificações: 1 não lida'
  return `Notificações: ${naoLidas} não lidas`
}

function resumoDeNaoLidas(naoLidas: number): string {
  if (naoLidas === 0) return 'Nenhuma não lida'
  if (naoLidas === 1) return '1 não lida'
  return `${naoLidas} não lidas`
}

/**
 * Sino de notificações no cabeçalho (US 138–142, 148): contador de não lidas anunciado a leitores
 * de tela, lista em Popover que leva ao Caso ou à Reunião, e marcação individual ou em lote.
 */
export function SinoDeNotificacoes() {
  const servico = useServico()
  const { sessao, conta } = useSessaoAutenticada()
  const navegar = useNavigate()
  // Reler o serviço ao mudar de rota para manter o contador atualizado imediatamente.
  useLocation()

  const [aberto, setAberto] = useState(false)
  const [, setVersao] = useState(0)
  const [anuncio, setAnuncio] = useState('')
  const ultimoEstado = useRef<{ contaId: string; naoLidas: number } | null>(null)

  const resultado = servico.notificacoes.listar(sessao)
  const { naoLidas, itens } = resultado.ok ? resultado.dados : { naoLidas: 0, itens: [] }

  // Anuncia mudanças no contador de não lidas para leitores de tela (US 148), inclusive ao trocar de Conta.
  useEffect(() => {
    const anterior = ultimoEstado.current
    ultimoEstado.current = { contaId: conta.id, naoLidas }
    if (!anterior || anterior.contaId !== conta.id) {
      if (naoLidas > 0) setAnuncio(rotuloDoContador(naoLidas))
      return
    }
    if (anterior.naoLidas !== naoLidas) {
      setAnuncio(rotuloDoContador(naoLidas))
    }
  }, [conta.id, naoLidas])

  function aoMudarAbertura(proximo: boolean) {
    setAberto(proximo)
    if (proximo) setVersao((v) => v + 1)
  }

  function abrirNotificacao(item: NotificacaoParaLeitura) {
    if (!item.lida) {
      servico.notificacoes.marcarComoLida(sessao, item.id)
      const restante = Math.max(0, naoLidas - 1)
      ultimoEstado.current = { contaId: conta.id, naoLidas: restante }
      setAnuncio(`Notificação marcada como lida. ${rotuloDoContador(restante)}.`)
      setVersao((v) => v + 1)
    }
    setAberto(false)
    navegar(item.destino)
  }

  function marcarUmaComoLida(item: NotificacaoParaLeitura) {
    const marcada = servico.notificacoes.marcarComoLida(sessao, item.id)
    if (!marcada.ok) return
    const restante = Math.max(0, naoLidas - 1)
    ultimoEstado.current = { contaId: conta.id, naoLidas: restante }
    setAnuncio(`Notificação marcada como lida. ${rotuloDoContador(restante)}.`)
    setVersao((v) => v + 1)
  }

  function marcarTodasComoLidas() {
    const feito = servico.notificacoes.marcarTodasComoLidas(sessao)
    if (!feito.ok) return
    ultimoEstado.current = { contaId: conta.id, naoLidas: 0 }
    setAnuncio('Todas as notificações foram marcadas como lidas.')
    setVersao((v) => v + 1)
  }

  return (
    <>
      <span aria-live="polite" aria-atomic="true" className="sr-only">
        {anuncio}
      </span>
      <Popover open={aberto} onOpenChange={aoMudarAbertura}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="relative" aria-label={rotuloDoContador(naoLidas)}>
            <BellIcon aria-hidden="true" className="size-5" />
            {naoLidas > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-notificacao px-1 text-xs leading-none font-bold text-notificacao-foreground"
              >
                {naoLidas > 99 ? '99+' : naoLidas}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          collisionPadding={8}
          aria-label="Notificações"
          className="w-[min(23rem,calc(100vw-1rem))] gap-0 p-0 text-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5">
            <div>
              <h2 className="font-bold text-foreground">Notificações</h2>
              <p className="text-xs text-muted-foreground">{resumoDeNaoLidas(naoLidas)}</p>
            </div>
            {naoLidas > 0 && (
              <Button type="button" variant="outline" size="xs" onClick={marcarTodasComoLidas}>
                <CheckCheckIcon aria-hidden="true" className="size-3.5" />
                Marcar todas como lidas
              </Button>
            )}
          </div>

          <div className="max-h-[min(24rem,60vh)] overflow-y-auto">
            {itens.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">Nenhuma notificação por enquanto.</p>
            ) : (
              <ul className="divide-y">
                {itens.map((item) => (
                  <li key={item.id} className={`space-y-2 p-3 ${item.lida ? 'bg-background' : 'bg-secondary'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className={
                          item.lida
                            ? 'inline-flex items-center rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground'
                            : 'inline-flex items-center rounded-full bg-info-soft px-2 py-0.5 font-semibold text-info-soft-foreground'
                        }
                      >
                        {item.lida ? 'Lida' : 'Não lida'}
                      </span>
                      <time dateTime={item.criadaEm} className="text-muted-foreground">
                        {formatarInstante(item.criadaEm)}
                      </time>
                    </div>

                    <button
                      type="button"
                      onClick={() => abrirNotificacao(item)}
                      className={`block w-full rounded-md text-left break-words underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                        item.lida ? 'font-normal text-foreground' : 'font-semibold text-foreground'
                      }`}
                    >
                      {item.texto}
                    </button>

                    {!item.lida && (
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => marcarUmaComoLida(item)}
                          aria-label={`Marcar como lida: ${item.texto}`}
                        >
                          <CheckIcon aria-hidden="true" className="size-3.5" />
                          Marcar como lida
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </>
  )
}
