import { CircleAlertIcon } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import type { Erro } from '@/servico'
import { LIMITE_DO_MOTIVO_DA_INATIVACAO as LIMITE_DO_MOTIVO, type ContaGerenciada } from '@/servico/contas/area'

/** Inativação de Conta com motivo (US 17, 18, 22). Contas nunca são excluídas (RN13). */
export function DialogoInativar({
  conta,
  gatilho,
  aoInativar,
}: {
  conta: ContaGerenciada
  gatilho: ReactNode
  aoInativar(conta: ContaGerenciada): void
}) {
  const servico = useServico()
  const { sessao } = useSessaoAutenticada()
  const [aberto, setAberto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<Erro | null>(null)
  const id = useId()

  function abrirOuFechar(abrir: boolean) {
    setAberto(abrir)
    if (abrir) {
      setMotivo('')
      setErro(null)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const resultado = servico.contas.inativar(sessao, conta.id, { motivo })
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    setAberto(false)
    aoInativar(resultado.dados)
  }

  const erroDoMotivo = erro?.campos?.motivo

  return (
    <Dialog open={aberto} onOpenChange={abrirOuFechar}>
      <DialogTrigger asChild>{gatilho}</DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Inativar a Conta de {conta.nome}?</DialogTitle>
          <DialogDescription>
            A Conta deixa de entrar no protótipo e as sessões abertas dela terminam. Nada do que ela registrou é
            apagado: Contas são inativadas, nunca excluídas.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={enviar} className="space-y-4">
          {erro && !erroDoMotivo && (
            <Alert variant="destructive">
              <CircleAlertIcon aria-hidden="true" />
              <AlertDescription>{erro.mensagem}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-motivo`}>Motivo da inativação</Label>
            <Textarea
              id={`${id}-motivo`}
              value={motivo}
              maxLength={LIMITE_DO_MOTIVO}
              onChange={(e) => setMotivo(e.target.value)}
              aria-invalid={erroDoMotivo ? true : undefined}
              aria-describedby={`${id}-ajuda${erroDoMotivo ? ` ${id}-erro` : ''}`}
            />
            <p id={`${id}-ajuda`} className="flex justify-between gap-2 text-sm text-muted-foreground">
              <span>Aparece para a pessoa quando ela tentar entrar.</span>
              <span>
                {motivo.length}/{LIMITE_DO_MOTIVO}
              </span>
            </p>
            {erroDoMotivo && (
              <p id={`${id}-erro`} role="alert" className="text-sm text-destructive">
                {erroDoMotivo}
              </p>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" className="bg-destructive text-primary-foreground hover:bg-destructive/90">
              Inativar Conta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
