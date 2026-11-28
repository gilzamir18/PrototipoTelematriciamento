import { SendIcon } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { CODIGOS, type Erro } from '@/servico'
import { LIMITE_DO_PEDIDO } from '@/servico/caso/pedido-de-informacoes'
import { TextoComContador } from './campos'

/**
 * Campo próprio da UBS para responder ao pedido de informações da Equipe (US 67). A resposta é
 * obrigatória; o serviço a confere e leva o Caso de volta à Análise.
 */
export function RespostaAoPedido({ casoId, aoResponder }: { casoId: string; aoResponder: (rotuloDoEstado: string) => void }) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [resposta, setResposta] = useState('')
  const [erro, setErro] = useState<Erro | null>(null)
  const campo = useRef<HTMLFormElement>(null)

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const respondido = servico.caso.responderInformacoes(sessao, { casoId, resposta })
    if (respondido.ok) return aoResponder(respondido.dados.rotuloDoEstado)
    setErro(respondido.erro)
    requestAnimationFrame(() => campo.current?.querySelector('textarea')?.focus())
  }

  const erroDoCampo = erro?.codigo === CODIGOS.CAMPOS_INVALIDOS ? erro.campos?.resposta : undefined
  return (
    <form ref={campo} noValidate onSubmit={enviar} className="space-y-3 rounded-lg border border-primary/40 bg-background p-3">
      <p className="text-sm">
        <span className="rounded-full bg-warning-soft px-2 py-0.5 font-semibold text-warning-soft-foreground">
          Aguardando sua resposta
        </span>{' '}
        O Caso volta à Análise da Equipe quando você responder.
      </p>
      {erro && !erroDoCampo && <ErroDoServico erro={erro} />}
      <TextoComContador
        id="resposta-ao-pedido"
        rotulo="Sua resposta à Equipe"
        valor={resposta}
        limite={LIMITE_DO_PEDIDO}
        erro={erroDoCampo}
        obrigatorio
        placeholder="Escreva aqui as informações pedidas..."
        aoMudar={setResposta}
      />
      <Button type="submit" size="lg">
        <SendIcon aria-hidden="true" />
        Enviar resposta
      </Button>
    </form>
  )
}
