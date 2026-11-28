import { CircleAlertIcon, Undo2Icon } from 'lucide-react'
import { useRef, useState } from 'react'
import { Alert, AlertTitle } from '@/components/ui/alert'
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
import type { Erro } from '@/servico'
import { LIMITE_DAS_ORIENTACOES, type CasoDaEquipe } from '@/servico/analise/area'
import { CabecalhoDoCaso } from '@/telas/caso/CabecalhoDoCaso'
import { TextoComContador } from '@/telas/solicitacao/campos'

const ID_DO_CAMPO = 'devolucao-orientacoes'

/**
 * "Devolver à UBS (com orientações)" (US 80): o Profissional de Referência conclui sem Reunião o
 * Caso em análise que a UBS pode conduzir sozinha. As telas dos clientes não desenham este diálogo;
 * ele segue o de "Agendar reunião de matriciamento" (págs. 19–20). O serviço confere as orientações
 * obrigatórias, a permissão e o estado; a tela só mostra a resposta.
 */
export function DialogoDevolucao({
  caso,
  rotulo,
  aoConcluir,
}: {
  caso: CasoDaEquipe
  rotulo: string
  aoConcluir: (aviso?: string) => void
}) {
  const [aberto, setAberto] = useState(false)
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <Button
        type="button"
        variant="outline"
        className="h-auto min-h-10 w-full bg-background py-2 whitespace-normal"
        onClick={() => setAberto(true)}
      >
        <Undo2Icon aria-hidden="true" />
        {rotulo}
      </Button>
      <DialogContent
        className="max-h-[90svh] overflow-y-auto sm:max-w-2xl"
        onOpenAutoFocus={(evento) => {
          evento.preventDefault()
          document.getElementById(ID_DO_CAMPO)?.focus()
        }}
      >
        {aberto && (
          <ConteudoDaDevolucao
            caso={caso}
            rotulo={rotulo}
            aoDevolver={() => {
              setAberto(false)
              aoConcluir('Caso devolvido à UBS com as orientações.')
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ConteudoDaDevolucao({
  caso,
  rotulo,
  aoDevolver,
}: {
  caso: CasoDaEquipe
  rotulo: string
  aoDevolver: () => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [orientacoes, setOrientacoes] = useState('')
  const [erro, setErro] = useState<Erro | null>(null)
  const aviso = useRef<HTMLDivElement>(null)

  function confirmar() {
    const devolvido = servico.analise.devolver(sessao, { casoId: caso.casoId, orientacoes })
    if (devolvido.ok) return aoDevolver()
    setErro(devolvido.erro)
    requestAnimationFrame(() => {
      if (devolvido.erro.campos?.orientacoes) document.getElementById(ID_DO_CAMPO)?.focus()
      else aviso.current?.focus()
    })
  }

  const erroDoCampo = erro?.campos?.orientacoes
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
          <Undo2Icon aria-hidden="true" className="size-7 shrink-0 text-primary" />
          {rotulo}
        </DialogTitle>
        <DialogDescription className="text-base text-foreground">
          Conclua sem Reunião o Caso {caso.protocolo} que a UBS pode conduzir sozinha. A {caso.ubs.nome} lerá as
          orientações no Caso.
        </DialogDescription>
      </DialogHeader>

      <CabecalhoDoCaso caso={caso} />

      <div ref={aviso} tabIndex={-1} className="outline-none empty:hidden">
        {erro && !erroDoCampo && (
          <Alert variant="destructive">
            <CircleAlertIcon aria-hidden="true" />
            <AlertTitle>{erro.mensagem}</AlertTitle>
          </Alert>
        )}
      </div>

      <TextoComContador
        id={ID_DO_CAMPO}
        rotulo="Orientações à UBS"
        ajuda="O que a equipe da UBS deve fazer para conduzir o Caso, e quando procurar o CAPS de novo."
        valor={orientacoes}
        limite={LIMITE_DAS_ORIENTACOES}
        erro={erroDoCampo}
        obrigatorio
        placeholder="Descreva as orientações à equipe da UBS..."
        aoMudar={setOrientacoes}
      />

      <DialogFooter className="gap-3 sm:justify-between">
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg">
            Cancelar
          </Button>
        </DialogClose>
        <Button type="button" size="lg" onClick={confirmar}>
          <Undo2Icon aria-hidden="true" />
          Confirmar devolução
        </Button>
      </DialogFooter>
    </>
  )
}
