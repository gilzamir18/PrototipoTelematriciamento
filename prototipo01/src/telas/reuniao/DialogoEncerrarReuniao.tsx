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
import type { CasoDaReuniao } from '@/servico/reuniao/area'
import { MensagemDeErro } from '@/telas/organizacao/componentes'

/** Confirmação antes de marcar um Caso aguardando como "não discutido" (US 124). */
export function DialogoMarcarNaoDiscutido({
  reuniaoId,
  caso,
  aoCancelar,
  aoConfirmar,
}: {
  reuniaoId: string
  caso: CasoDaReuniao
  aoCancelar: () => void
  aoConfirmar: (aviso: string) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aberto, setAberto] = useState(true)
  const [erro, setErro] = useState<Erro | null>(null)
  const marcou = useRef(false)

  return (
    <AlertDialog open={aberto} onOpenChange={setAberto}>
      <AlertDialogContent
        onCloseAutoFocus={(evento) => {
          if (!marcou.current) return aoCancelar()
          evento.preventDefault()
          aoConfirmar(`Caso ${caso.usuarioSus} marcado como não discutido. Ele voltou para Em análise e pode ser agendado em outra Reunião.`)
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Marcar Caso como não discutido?</AlertDialogTitle>
          <AlertDialogDescription>
            O Caso {caso.usuarioSus} ({caso.protocolo ?? 'sem protocolo'}) será registrado como não discutido nesta Reunião e voltará
            para Em análise, podendo ser agendado em outra Reunião.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {erro && <MensagemDeErro mensagem={erro.mensagem} />}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <Button
            onClick={() => {
              const resultado = servico.reuniao.marcarNaoDiscutido(sessao, { reuniaoId, casoId: caso.casoId })
              if (!resultado.ok) return setErro(resultado.erro)
              marcou.current = true
              setAberto(false)
            }}
          >
            Marcar como não discutido
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Confirmação antes de "Encerrar reunião" (US 126, 129). */
export function DialogoEncerrarReuniao({
  reuniaoId,
  aoCancelar,
  aoEncerrar,
}: {
  reuniaoId: string
  aoCancelar: () => void
  aoEncerrar: (aviso: string) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aberto, setAberto] = useState(true)
  const [erro, setErro] = useState<Erro | null>(null)
  const encerrou = useRef(false)

  return (
    <AlertDialog open={aberto} onOpenChange={setAberto}>
      <AlertDialogContent
        onCloseAutoFocus={(evento) => {
          if (!encerrou.current) return aoCancelar()
          evento.preventDefault()
          aoEncerrar('Reunião encerrada. O horário real de fim foi registrado e a Ata da Reunião agora é só para leitura.')
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Encerrar a Reunião?</AlertDialogTitle>
          <AlertDialogDescription>
            O horário real de fim será registrado, a Reunião passará a Realizada e a Ata da Reunião ficará só para leitura.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {erro && <MensagemDeErro mensagem={erro.mensagem} />}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <Button
            onClick={() => {
              const resultado = servico.reuniao.encerrarReuniao(sessao, reuniaoId)
              if (!resultado.ok) return setErro(resultado.erro)
              encerrou.current = true
              setAberto(false)
            }}
          >
            Encerrar reunião
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
