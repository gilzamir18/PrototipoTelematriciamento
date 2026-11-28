import { CircleAlertIcon, SendIcon, UsersRoundIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { CODIGOS, type Erro } from '@/servico'
import { ErroDoCampo } from './campos'
import { APOIO_DO_CAPS } from './rotulos'

/**
 * "Enviar solicitação" da etapa 6 (págs. 16–17; US 59–64). Grava a etapa antes (`antesDeAbrir`)
 * e abre o modal com a Equipe da etapa 1 marcada. "Confirmar envio" chama o serviço, que confere
 * os obrigatórios, a confirmação e a Equipe, e gera o protocolo; a tela só mostra a resposta.
 */
export function EnviarSolicitacao({ casoId, antesDeAbrir }: { casoId: string; antesDeAbrir: () => boolean }) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <Button type="button" size="lg" onClick={() => antesDeAbrir() && setAberto(true)}>
        <SendIcon aria-hidden="true" />
        Enviar solicitação
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          {aberto && <ConteudoDoEnvio casoId={casoId} />}
        </DialogContent>
      </Dialog>
    </>
  )
}

function ConteudoDoEnvio({ casoId }: { casoId: string }) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const navegar = useNavigate()
  // Lido uma vez ao abrir: as Equipes ativas da Região e a Equipe da etapa 1, já marcada (US 59).
  const [inicial] = useState(() => {
    const opcoes = servico.caso.opcoesDaSolicitacao(sessao)
    if (!opcoes.ok) return opcoes
    const aberta = servico.caso.abrirSolicitacao(sessao, casoId)
    if (!aberta.ok) return aberta
    return { ok: true as const, equipes: opcoes.dados.servicosMatriciadores, equipeId: aberta.dados.identificacao.equipeId }
  })
  const [equipeId, setEquipeId] = useState((inicial.ok && inicial.equipeId) || '')
  const [erro, setErro] = useState<Erro | null>(null)
  const aviso = useRef<HTMLDivElement>(null)

  if (!inicial.ok) return <ErroDoServico erro={inicial.erro} />
  const { equipes } = inicial

  function confirmar() {
    const enviado = servico.caso.enviarSolicitacao(sessao, { casoId, equipeId })
    if (enviado.ok) return navegar(`/solicitacoes/${casoId}/resumo`)
    setErro(enviado.erro)
    requestAnimationFrame(() => aviso.current?.focus())
  }

  const erroDaEquipe = erro?.codigo === CODIGOS.CAMPOS_INVALIDOS ? erro.campos?.equipeId : undefined
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
          <SendIcon aria-hidden="true" className="size-7 shrink-0 text-primary" />
          Enviar solicitação
        </DialogTitle>
        <DialogDescription className="text-base text-foreground">
          Selecione a equipe matriciadora que receberá esta solicitação de apoio:
        </DialogDescription>
      </DialogHeader>

      <div ref={aviso} tabIndex={-1} className="outline-none empty:hidden">
        {erro && !erroDaEquipe && (
          <Alert variant="destructive">
            <CircleAlertIcon aria-hidden="true" />
            <AlertTitle>{erro.mensagem}</AlertTitle>
            {erro.campos && (
              <AlertDescription>
                <ul className="list-disc pl-4">
                  {Object.entries(erro.campos).map(([campo, mensagem]) => (
                    <li key={campo}>{mensagem}</li>
                  ))}
                </ul>
              </AlertDescription>
            )}
          </Alert>
        )}
      </div>

      {equipes.length === 0 ? (
        <Alert>
          <CircleAlertIcon aria-hidden="true" />
          <AlertTitle>A sua Região não tem Equipe de matriciamento ativa.</AlertTitle>
          <AlertDescription>
            A Solicitação continua salva como rascunho. Procure o Coordenador da RAPS.
          </AlertDescription>
        </Alert>
      ) : (
        <RadioGroup
          value={equipeId}
          onValueChange={setEquipeId}
          aria-label="Equipe de matriciamento"
          aria-required
          aria-invalid={erroDaEquipe ? true : undefined}
          aria-describedby={erroDaEquipe ? 'envio-equipe-erro' : undefined}
          className="gap-3"
        >
          {equipes.map((equipe) => (
            <label
              key={equipe.id}
              htmlFor={`envio-${equipe.id}`}
              className="flex cursor-pointer items-center gap-4 rounded-xl border p-4 has-data-checked:border-primary has-data-checked:bg-accent"
            >
              <RadioGroupItem
                id={`envio-${equipe.id}`}
                value={equipe.id}
                aria-labelledby={`envio-${equipe.id}-nome`}
                aria-describedby={`envio-${equipe.id}-apoio`}
              />
              <UsersRoundIcon aria-hidden="true" className="size-8 shrink-0 text-primary" />
              <span className="min-w-0">
                <span id={`envio-${equipe.id}-nome`} className="block text-lg font-bold">
                  {equipe.nome}
                </span>
                <span id={`envio-${equipe.id}-apoio`} className="block text-sm">
                  {APOIO_DO_CAPS[equipe.tipoCaps]}
                </span>
              </span>
            </label>
          ))}
        </RadioGroup>
      )}
      <ErroDoCampo id="envio-equipe-erro" mensagem={erroDaEquipe} />

      <DialogFooter className="gap-3 sm:justify-center">
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg">
            Cancelar
          </Button>
        </DialogClose>
        <Button type="button" size="lg" disabled={equipes.length === 0} onClick={confirmar}>
          <SendIcon aria-hidden="true" />
          Confirmar envio
        </Button>
      </DialogFooter>
    </>
  )
}
