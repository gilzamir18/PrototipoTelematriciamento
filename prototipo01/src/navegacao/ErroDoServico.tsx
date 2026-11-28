import { CircleAlertIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useSessao } from '@/contexto-sessao'
import { CODIGOS, type Erro } from '@/servico'
import { TelaSemPermissao } from './TelaSemPermissao'

/**
 * O que uma tela mostra quando a operação que a alimenta falha: "sem permissão" (o serviço recusou
 * o Perfil ou o vínculo), volta ao login (sessão terminou) ou a mensagem do serviço.
 *
 * ```tsx
 * const resultado = servico.area.operacao(sessao)
 * if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
 * ```
 */
export function ErroDoServico({ erro }: { erro: Erro }) {
  if (erro.codigo === CODIGOS.SEM_PERMISSAO) return <TelaSemPermissao mensagem={erro.mensagem} />
  if (erro.codigo === CODIGOS.SESSAO_INVALIDA) return <SessaoTerminada mensagem={erro.mensagem} />
  return (
    <Alert variant="destructive">
      <CircleAlertIcon aria-hidden="true" />
      <AlertTitle>Não foi possível abrir esta tela</AlertTitle>
      <AlertDescription>{erro.mensagem}</AlertDescription>
    </Alert>
  )
}

/**
 * A sessão deixou de valer (dados restaurados em outra aba, Conta inativada…): esquece a sessão
 * deste navegador, e a área autenticada leva à tela de entrada com o aviso.
 */
function SessaoTerminada({ mensagem }: { mensagem: string }) {
  const { esquecer } = useSessao()
  useEffect(() => esquecer(mensagem), [esquecer, mensagem])
  return null
}
