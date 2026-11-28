import { EyeOffIcon, FileTextIcon } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { AnexoAberto, AnexoListado, CategoriaDoAnexo } from '@/servico/anexo/area'
import { CODIGOS, type Resultado } from '@/servico'
import { formatarInstante } from '@/telas/solicitacao/formato'
import { formatarTamanho } from './formato'

const ROTULO_DA_CATEGORIA: Record<CategoriaDoAnexo, string | null> = {
  GENOGRAMA: 'Genograma',
  ECOMAPA: 'Ecomapa',
  OUTRO: null,
}

/**
 * "Arquivos anexados (N)" (pág. 16; US 57): nome, tipo, tamanho, quem enviou e quando. "Abrir" mostra
 * o aviso do serviço de que a visualização não está disponível no protótipo (US 58).
 */
export function ListaDeAnexos({ anexos, mostrarCategoria }: { anexos: AnexoListado[]; mostrarCategoria: boolean }) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aberto, setAberto] = useState<Resultado<AnexoAberto> | null>(null)
  // O diálogo é controlado (sem DialogTrigger): ao fechar, o foco volta ao "Abrir" que o abriu.
  const gatilho = useRef<HTMLButtonElement | null>(null)
  const id = useId()

  function fechar() {
    setAberto(null)
    requestAnimationFrame(() => gatilho.current?.focus())
  }

  return (
    <div className="space-y-2 rounded-lg bg-accent px-3 py-2 text-accent-foreground">
      <h4 id={`${id}-titulo`} className="flex items-center gap-2 text-sm font-semibold">
        <FileTextIcon aria-hidden="true" className="size-5 shrink-0" />
        Arquivos anexados ({anexos.length})
      </h4>
      {anexos.length === 0 ? (
        <p className="text-sm">Nenhum arquivo inserido.</p>
      ) : (
        <ul aria-labelledby={`${id}-titulo`} className="divide-y divide-accent-foreground/20">
          {anexos.map((anexo) => {
            const categoria = mostrarCategoria ? ROTULO_DA_CATEGORIA[anexo.categoria] : null
            return (
              <li key={anexo.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium break-all">
                    {anexo.nome}
                    {categoria && (
                      <span className="ml-2 inline-block rounded-full bg-background px-2 py-0.5 text-xs font-medium whitespace-nowrap text-foreground">
                        {categoria}
                      </span>
                    )}
                  </p>
                  <p>
                    {anexo.tipo} · {formatarTamanho(anexo.tamanho)} · enviado por {anexo.enviadoPor} em{' '}
                    {formatarInstante(anexo.enviadoEm)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={(evento) => {
                    gatilho.current = evento.currentTarget
                    setAberto(servico.anexo.abrirAnexo(sessao, anexo.id))
                  }}
                >
                  Abrir<span className="sr-only"> {anexo.nome}</span>
                </Button>
              </li>
            )
          })}
        </ul>
      )}

      <Dialog open={aberto !== null} onOpenChange={(abrir) => !abrir && fechar()}>
        {aberto && (
          <DialogContent className="sm:max-w-md" onCloseAutoFocus={(evento) => evento.preventDefault()}>
            {aberto.ok ? (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <EyeOffIcon aria-hidden="true" className="size-5 shrink-0" />
                    Visualização indisponível
                  </DialogTitle>
                  <DialogDescription>{aberto.dados.aviso}</DialogDescription>
                </DialogHeader>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="font-semibold">Arquivo</dt>
                  <dd className="break-all">{aberto.dados.anexo.nome}</dd>
                  <dt className="font-semibold">Tipo</dt>
                  <dd>{aberto.dados.anexo.tipo}</dd>
                  <dt className="font-semibold">Tamanho</dt>
                  <dd>{formatarTamanho(aberto.dados.anexo.tamanho)}</dd>
                  <dt className="font-semibold">Enviado por</dt>
                  <dd>{aberto.dados.anexo.enviadoPor}</dd>
                  <dt className="font-semibold">Em</dt>
                  <dd>{formatarInstante(aberto.dados.anexo.enviadoEm)}</dd>
                </dl>
              </>
            ) : (
              <>
                {aberto.erro.codigo === CODIGOS.SESSAO_INVALIDA && <ErroDoServico erro={aberto.erro} />}
                <DialogHeader>
                  <DialogTitle>Não foi possível abrir o Anexo</DialogTitle>
                  <DialogDescription>{aberto.erro.mensagem}</DialogDescription>
                </DialogHeader>
              </>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button">Entendi</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
