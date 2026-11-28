import { CheckCircle2Icon } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import type { Erro } from '@/servico'
import type { CasoDaEquipe } from '@/servico/analise/area'
import { MensagemDeErro } from '@/telas/organizacao/componentes'

/**
 * "Concluir Caso" (US 136; RF24): o Profissional de Referência conclui um Caso em Acompanhamento,
 * com confirmação explicando que o Caso e o PTS ficarão só para leitura. Ao fechar depois de
 * concluir, chama `aoConcluir` no `onCloseAutoFocus` para a tela reler o Caso, anunciar no
 * `role="status"`, mudar de aba e devolver o foco ao Caso.
 */
export function DialogoConcluirCaso({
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
  const [erro, setErro] = useState<Erro | null>(null)
  const concluiu = useRef(false)

  function abrirOuFechar(abrir: boolean) {
    setAberto(abrir)
    if (abrir) setErro(null)
  }

  function confirmar() {
    const resultado = servico.analise.concluir(sessao, caso.casoId)
    if (!resultado.ok) return setErro(resultado.erro)
    concluiu.current = true
    setAberto(false)
  }

  return (
    <AlertDialog open={aberto} onOpenChange={abrirOuFechar}>
      <Button
        type="button"
        className="h-auto min-h-10 w-full py-2 whitespace-normal"
        onClick={() => abrirOuFechar(true)}
      >
        <CheckCircle2Icon aria-hidden="true" />
        {rotulo}
      </Button>
      <AlertDialogContent
        onCloseAutoFocus={(evento) => {
          if (!concluiu.current) return
          concluiu.current = false
          evento.preventDefault()
          aoConcluir('Caso concluído. O Caso e o PTS agora são só para leitura.')
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Concluir o Caso?</AlertDialogTitle>
          <AlertDialogDescription>
            O Caso {caso.protocolo ?? ''} ({caso.ubs.nome}) será concluído e passará para a aba Concluídas. Depois de
            concluído, o Caso e o PTS ficarão só para leitura.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {erro && <MensagemDeErro mensagem={erro.mensagem} />}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <Button type="button" onClick={confirmar}>
            <CheckCircle2Icon aria-hidden="true" />
            Confirmar conclusão
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
