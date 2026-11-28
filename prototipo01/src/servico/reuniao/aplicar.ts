/**
 * Ponto único que cria e muda uma Reunião de matriciamento (spec #1, "Máquina de estados da
 * Reunião"). Toda operação, depois de conferir as condições da ação (horários, composição, vínculo…),
 * chama uma destas funções, que devolvem a Reunião **sem gravar**: quem chama grava com
 * `reunioes.gravar`, junto com o Caso alterado por `caso/aplicar`. Nunca escreva
 * `reuniao.estado = …` nem `situacao = …` fora daqui.
 */
import { agora, type Contexto } from '../nucleo/contexto'
import { falha, sucesso, type Resultado } from '../resultado'
import {
  CODIGOS_DA_REUNIAO,
  transicionarReuniao,
  transicionarSituacao,
  type AcaoDaReuniao,
  type AcaoNaSituacao,
} from './maquina-de-estados'
import type { CasoNaReuniao, Reuniao } from './repositorio'

/** Os dados da Reunião que quem agenda define; o resto (estado, histórico, carimbos) vem daqui. */
export type DadosDaReuniao = Pick<Reuniao, 'equipeId' | 'modalidade' | 'data' | 'inicio' | 'local' | 'composicao'>

/** Os dados do Caso na Reunião que quem agenda define. */
export type DadosDoCasoNaReuniao = Pick<CasoNaReuniao, 'casoId' | 'horario' | 'duracaoEmMinutos' | 'participantes' | 'objetivos'>

/** "Agendar com um Caso": a Reunião nasce AGENDADA, com o Caso AGUARDANDO. */
export function criarReuniao(
  ctx: Contexto,
  dados: DadosDaReuniao,
  caso: DadosDoCasoNaReuniao,
  contaId: string,
): Resultado<Reuniao> {
  const transicao = transicionarReuniao(null, 'AGENDAR_COM_CASO')
  if (!transicao.ok) return transicao
  const situacao = transicionarSituacao(null, 'AGENDAR_COM_CASO')
  if (!situacao.ok) return situacao
  const em = agora(ctx)
  return sucesso({
    id: ctx.gerarId(),
    ...dados,
    estado: transicao.dados.para,
    inicioReal: null,
    fimReal: null,
    casos: [{ ...caso, situacao: situacao.dados, inicioReal: null, fimReal: null, incluidoEm: em, incluidoPor: contaId }],
    historico: [{ acao: 'AGENDAR_COM_CASO', de: null, para: transicao.dados.para, contaId, em, casoId: caso.casoId }],
    criadoEm: em,
    criadoPor: contaId,
    alteradoEm: em,
    alteradoPor: contaId,
  })
}

/**
 * Aplica a ação da máquina de estados à Reunião e devolve a Reunião alterada, **sem gravar**:
 * recusa com `TRANSICAO_INVALIDA_DA_REUNIAO` se a ação não vale no estado atual, grava o estado
 * (e o início real ao iniciar, o fim real ao encerrar), acrescenta a ação ao histórico e carimba
 * `alteradoEm`/`alteradoPor`.
 */
export function aplicarNaReuniao(
  ctx: Contexto,
  reuniao: Reuniao,
  acao: AcaoDaReuniao,
  contaId: string,
  casoId?: string,
): Resultado<Reuniao> {
  const transicao = transicionarReuniao(reuniao.estado, acao)
  if (!transicao.ok) return transicao
  const em = agora(ctx)
  return sucesso({
    ...reuniao,
    estado: transicao.dados.para,
    inicioReal: acao === 'INICIAR' ? em : reuniao.inicioReal,
    fimReal: acao === 'ENCERRAR' ? em : reuniao.fimReal,
    historico: [
      ...reuniao.historico,
      { acao, de: reuniao.estado, para: transicao.dados.para, contaId, em, ...(casoId ? { casoId } : {}) },
    ],
    alteradoEm: em,
    alteradoPor: contaId,
  })
}

/**
 * Aplica à Reunião uma ação sobre um dos seus Casos (abrir, encerrar, marcar "não discutido") e
 * muda a situação dele pela tabela `TRANSICOES_DA_SITUACAO`. Devolve a Reunião alterada, sem gravar.
 */
export function aplicarNaSituacao(
  ctx: Contexto,
  reuniao: Reuniao,
  casoId: string,
  acao: Exclude<AcaoNaSituacao, 'AGENDAR_COM_CASO' | 'INCLUIR_CASO'>,
  contaId: string,
): Resultado<Reuniao> {
  const caso = reuniao.casos.find((item) => item.casoId === casoId)
  if (!caso) return falha(CODIGOS_DA_REUNIAO.TRANSICAO_INVALIDA_DA_REUNIAO, 'Este Caso não está na Reunião.')
  const situacao = transicionarSituacao(caso.situacao, acao)
  if (!situacao.ok) return situacao
  const aplicada = aplicarNaReuniao(ctx, reuniao, acao, contaId, casoId)
  if (!aplicada.ok) return aplicada
  const em = agora(ctx)
  return sucesso({
    ...aplicada.dados,
    casos: aplicada.dados.casos.map((item) =>
      item.casoId !== casoId
        ? item
        : {
            ...item,
            situacao: situacao.dados,
            inicioReal: situacao.dados === 'EM_DISCUSSAO' ? em : item.inicioReal,
            fimReal: situacao.dados === 'ENCERRADO' ? em : item.fimReal,
          },
    ),
  })
}

/**
 * "Incluir Caso" numa Reunião AGENDADA: a ação entra no histórico da Reunião e o Caso, AGUARDANDO,
 * no seu horário. As condições (horário sem sobreposição, Equipe da Reunião) são conferidas antes
 * pela operação. Devolve a Reunião alterada, sem gravar.
 */
export function incluirNaReuniao(ctx: Contexto, reuniao: Reuniao, caso: DadosDoCasoNaReuniao, contaId: string): Resultado<Reuniao> {
  if (reuniao.casos.some((item) => item.casoId === caso.casoId)) {
    return falha(CODIGOS_DA_REUNIAO.TRANSICAO_INVALIDA_DA_REUNIAO, 'Este Caso já está na Reunião.')
  }
  const situacao = transicionarSituacao(null, 'INCLUIR_CASO')
  if (!situacao.ok) return situacao
  const aplicada = aplicarNaReuniao(ctx, reuniao, 'INCLUIR_CASO', contaId, caso.casoId)
  if (!aplicada.ok) return aplicada
  const em = agora(ctx)
  return sucesso({
    ...aplicada.dados,
    casos: [...aplicada.dados.casos, { ...caso, situacao: situacao.dados, inicioReal: null, fimReal: null, incluidoEm: em, incluidoPor: contaId }],
  })
}
