import { useRef, useState } from 'react'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { CODIGOS, type Erro } from '@/servico'
import type { EtapaDaSolicitacao, Solicitacao } from '@/servico/caso/area'

/** Para onde ir depois de gravar a etapa: outra etapa (1 a 6) ou o resumo. */
export type Destino = number | 'resumo'

export type Retorno =
  | { tipo: 'salvo'; em: string }
  | { tipo: 'pendencias'; campos: Record<string, string> }
  | { tipo: 'invalido'; mensagem: string; campos: Record<string, string> }

/** O que o botão pediu: só salvar, ou salvar e sair para outra etapa ou para o resumo. */
export type Acao = { tipo: 'rascunho' } | { tipo: 'avancar'; destino: number } | { tipo: 'sair'; destino: Destino }

/**
 * Estado de uma das etapas 2 a 6: os valores digitados e o retorno do último "Salvar rascunho",
 * "Voltar" ou "Avançar". Toda saída da etapa grava antes, para não perder o que foi digitado (US 50);
 * só "Avançar" para quando faltam obrigatórios (US 51). As regras vêm do serviço.
 */
export function useEtapa<E extends EtapaDaSolicitacao>({
  casoId,
  etapa,
  inicial,
  aoSalvar,
  irPara,
}: {
  casoId: string
  etapa: E
  inicial: Solicitacao[E]
  /** Depois de gravar: a tela atualiza o stepper e o carimbo de alteração. */
  aoSalvar: () => void
  irPara: (destino: Destino) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [valores, setValores] = useState<Solicitacao[E]>(inicial)
  const [retorno, setRetorno] = useState<Retorno | null>(null)
  const [erroGrave, setErroGrave] = useState<Erro | null>(null)
  const resumo = useRef<HTMLDivElement>(null)

  const mudar = <C extends keyof Solicitacao[E]>(campo: C, valor: Solicitacao[E][C]) =>
    setValores((atuais) => ({ ...atuais, [campo]: valor }))

  const focarResumo = () => requestAnimationFrame(() => resumo.current?.focus())

  /** Grava a etapa e segue a ação; devolve `true` se gravou (o Envio só abre depois de gravar). */
  function salvar(acao: Acao): boolean {
    const resultado = servico.caso.salvarEtapa(sessao, { casoId, etapa, dados: valores } as Parameters<
      typeof servico.caso.salvarEtapa
    >[1])
    if (!resultado.ok) {
      if (resultado.erro.codigo !== CODIGOS.CAMPOS_INVALIDOS) {
        setErroGrave(resultado.erro)
        return false
      }
      setRetorno({ tipo: 'invalido', mensagem: resultado.erro.mensagem, campos: resultado.erro.campos ?? {} })
      focarResumo()
      return false
    }
    aoSalvar()
    const { pendencias } = resultado.dados
    if (acao.tipo === 'avancar' && Object.keys(pendencias).length > 0) {
      setRetorno({ tipo: 'pendencias', campos: pendencias })
      focarResumo()
    } else if (acao.tipo === 'rascunho') {
      setRetorno({ tipo: 'salvo', em: resultado.dados.alteradoEm })
    } else {
      irPara(acao.destino)
    }
    return true
  }

  const erros = retorno && retorno.tipo !== 'salvo' ? retorno.campos : {}
  return { valores, mudar, salvar, retorno, erros, erroGrave, resumo }
}
