import { ArrowLeftIcon, MessageCircleIcon, SendIcon } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { CODIGOS, type Erro } from '@/servico'
import type { CasoDaEquipe } from '@/servico/analise/area'
import { LIMITE_DO_PEDIDO } from '@/servico/caso/pedido-de-informacoes'
import { TextoComContador } from '@/telas/solicitacao/campos'

/**
 * "Solicitar informações adicionais" (pág. 18; US 79). As telas dos clientes não desenham este
 * diálogo; ele segue o de "Agendar reunião de matriciamento" (págs. 19–20). A pergunta é obrigatória;
 * o serviço a confere e leva o Caso a "Aguardando a UBS". Depois que o diálogo fecha, `aoConcluir`
 * faz a tela reler o Caso.
 */
export function SolicitarInformacoes({
  caso,
  rotulo,
  aoConcluir,
}: {
  caso: CasoDaEquipe
  rotulo: string
  aoConcluir: (aviso?: string) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aberto, setAberto] = useState(false)
  const [pergunta, setPergunta] = useState('')
  const [erro, setErro] = useState<Erro | null>(null)
  const concluiu = useRef(false)
  const formulario = useRef<HTMLFormElement>(null)

  function abrirOuFechar(abrir: boolean) {
    setAberto(abrir)
    if (abrir) {
      setPergunta('')
      setErro(null)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const pedido = servico.analise.solicitarInformacoes(sessao, { casoId: caso.casoId, pergunta })
    if (pedido.ok) {
      concluiu.current = true
      setAberto(false)
      return
    }
    setErro(pedido.erro)
    requestAnimationFrame(() => formulario.current?.querySelector('textarea')?.focus())
  }

  const erroDoCampo = erro?.codigo === CODIGOS.CAMPOS_INVALIDOS ? erro.campos?.pergunta : undefined
  const usuario = caso.usuarioSus ? `${caso.usuarioSus.iniciais} (${caso.usuarioSus.idade} anos)` : '—'
  return (
    <Dialog open={aberto} onOpenChange={abrirOuFechar}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="h-auto min-h-10 w-full bg-background py-2 whitespace-normal">
          <MessageCircleIcon aria-hidden="true" />
          {rotulo}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[90svh] overflow-y-auto sm:max-w-2xl"
        onCloseAutoFocus={(evento) => {
          // O botão some quando o Caso passa a aguardar a UBS: a tela relê o Caso e cuida do foco.
          if (!concluiu.current) return
          concluiu.current = false
          evento.preventDefault()
          aoConcluir('Pergunta enviada à UBS. O Caso agora aguarda a resposta dela.')
        }}
      >
        <form ref={formulario} noValidate onSubmit={enviar} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
              <MessageCircleIcon aria-hidden="true" className="size-7 shrink-0 text-primary" />
              Solicitar informações adicionais
            </DialogTitle>
            <DialogDescription className="text-base text-foreground">
              A pergunta vai para a UBS de origem, e o Caso fica aguardando a resposta dela antes de seguir na Análise.
            </DialogDescription>
          </DialogHeader>

          <dl className="grid gap-3 rounded-xl bg-muted p-3 sm:grid-cols-3">
            <div>
              <dt className="text-sm font-semibold">UBS de origem</dt>
              <dd>{caso.ubs.nome}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold">Usuário(a)</dt>
              <dd>{usuario}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold">Protocolo</dt>
              <dd>{caso.protocolo ?? '—'}</dd>
            </div>
          </dl>

          {erro && !erroDoCampo && <ErroDoServico erro={erro} />}

          <TextoComContador
            id="pergunta-a-ubs"
            rotulo="Pergunta à UBS"
            ajuda="Diga o que a Equipe precisa saber para continuar a Análise."
            valor={pergunta}
            limite={LIMITE_DO_PEDIDO}
            erro={erroDoCampo}
            obrigatorio
            placeholder="Escreva a pergunta..."
            aoMudar={setPergunta}
          />

          <DialogFooter className="gap-3 sm:justify-between">
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg">
                <ArrowLeftIcon aria-hidden="true" />
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" size="lg">
              <SendIcon aria-hidden="true" />
              Enviar pergunta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
