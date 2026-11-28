/**
 * Ponto único que muda um Caso existente (spec #1, "Máquina de estados do Caso").
 *
 * Toda operação, de qualquer área (Solicitação, Análise, Reunião, Acompanhamento…), que muda o
 * estado de um Caso ou o edita chama `aplicar` depois de conferir as condições da ação (campos
 * obrigatórios, vínculo, Reunião AGENDADA…). Nunca escreva `caso.estado = …` fora daqui.
 */
import { agora, type Contexto } from '../nucleo/contexto'
import { sucesso, type Resultado } from '../resultado'
import { transicionar, type AcaoDoCaso } from './maquina-de-estados'
import type { Caso } from './repositorio'

/**
 * Aplica a ação da máquina de estados ao Caso e devolve o Caso alterado, **sem gravar**:
 * - recusa com `TRANSICAO_INVALIDA` se a ação não vale no estado atual;
 * - grava `estado` e `motivoDaConclusao` conforme a linha de `TRANSICOES`;
 * - acrescenta ao histórico só as mudanças de estado (edições ficam no carimbo);
 * - carimba `alteradoEm`/`alteradoPor`.
 *
 * Quem chama junta os seus dados ao Caso devolvido e grava com `casos.gravar`.
 */
export function aplicar(ctx: Contexto, caso: Caso, acao: AcaoDoCaso, contaId: string): Resultado<Caso> {
  const transicao = transicionar(caso.estado, acao)
  if (!transicao.ok) return transicao
  const em = agora(ctx)
  return sucesso({
    ...caso,
    estado: transicao.dados.para,
    motivoDaConclusao: transicao.dados.motivo ?? caso.motivoDaConclusao,
    historico:
      transicao.dados.para === caso.estado
        ? caso.historico
        : [...caso.historico, { acao, de: caso.estado, para: transicao.dados.para, contaId, em }],
    alteradoEm: em,
    alteradoPor: contaId,
  })
}
