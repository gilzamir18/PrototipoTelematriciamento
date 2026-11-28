/**
 * Emissão de notificações nas transições relevantes do fluxo (spec #1, US 139–141).
 *
 * Destinatários sempre filtrados por Contas ativas:
 * - Equipe: Profissional de Referência ativo do CAPS da Equipe + Matriciadores ativos da Equipe;
 * - Profissionais da UBS do Caso: Contas ativas `PROFISSIONAL_UBS` da `caso.ubsId`;
 * - Matriciadores da composição: Contas ativas `MATRICIADOR` presentes na composição da Reunião.
 *
 * Privacidade entre Casos: notificações à UBS nunca citam outros Casos nem a quantidade de Casos
 * de uma Reunião.
 */
import { casos, type Caso } from '../caso/repositorio'
import { contas } from '../contas/repositorio'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { agora, type Contexto } from '../nucleo/contexto'
import { dataParaExibir } from '../nucleo/datas'
import { unidades } from '../organizacao/repositorio'
import type { Reuniao } from '../reuniao/repositorio'
import { usuariosSus } from '../usuario-sus/repositorio'
import { notificacoes, type TipoDeNotificacao } from './repositorio'

const PARTICULAS = ['da', 'de', 'do', 'das', 'dos', 'e']

function iniciaisDoNome(nome: string): string {
  return nome
    .split(/\s+/)
    .filter((parte) => parte && !PARTICULAS.includes(parte.toLowerCase()))
    .map((parte) => `${parte[0].toUpperCase()}.`)
    .join('')
}

/** Rótulo conciso do Caso sem expor nome completo: `R.C.B. (MAT-2026-0157)`. */
export function rotuloDoCaso(ctx: Contexto, caso: Caso): string {
  const usuarioId = caso.solicitacao.identificacao.usuarioSusId
  const usuario = usuarioId ? usuariosSus.obter(ctx, usuarioId) : undefined
  const iniciais = usuario ? iniciaisDoNome(usuario.nome) : null
  if (iniciais && caso.protocolo) return `${iniciais} (${caso.protocolo})`
  return caso.protocolo ?? iniciais ?? caso.id
}

function nomeDoCaps(ctx: Contexto, equipeId: string | null): string {
  const equipe = equipeId ? equipesDeMatriciamento.obter(ctx, equipeId) : undefined
  const caps = equipe ? unidades.obter(ctx, equipe.capsId) : undefined
  return caps?.nome ?? 'A Equipe de matriciamento'
}

function nomeDaUbs(ctx: Contexto, ubsId: string): string {
  return unidades.obter(ctx, ubsId)?.nome ?? 'A UBS'
}

/** Contas ativas da Equipe: Profissional de Referência ativo do CAPS + Matriciadores ativos da Equipe. */
function contasAtivasDaEquipe(ctx: Contexto, equipeId: string | null): string[] {
  const equipe = equipeId ? equipesDeMatriciamento.obter(ctx, equipeId) : undefined
  if (!equipe) return []
  return contas
    .listar(ctx)
    .filter(
      (conta) =>
        conta.ativa &&
        ((conta.perfil === 'PROFISSIONAL_REFERENCIA' && conta.capsId === equipe.capsId) ||
          (conta.perfil === 'MATRICIADOR' && conta.equipeId === equipe.id)),
    )
    .map((conta) => conta.id)
}

/** Contas ativas de Profissionais da UBS vinculadas à `ubsId` do Caso. */
function contasAtivasDaUbs(ctx: Contexto, ubsId: string): string[] {
  return contas
    .listar(ctx)
    .filter((conta) => conta.ativa && conta.perfil === 'PROFISSIONAL_UBS' && conta.ubsId === ubsId)
    .map((conta) => conta.id)
}

/** Matriciadores ativos presentes na lista de composição informada. */
function contasAtivasDaComposicao(ctx: Contexto, composicao: readonly string[]): string[] {
  const ativos: string[] = []
  for (const contaId of composicao) {
    const conta = contas.obter(ctx, contaId)
    if (conta?.ativa && conta.perfil === 'MATRICIADOR') ativos.push(conta.id)
  }
  return ativos
}

function emitirParaContas(
  ctx: Contexto,
  destinatarios: Iterable<string>,
  dados: { tipo: TipoDeNotificacao; texto: string; destino: string },
): void {
  const criadaEm = agora(ctx)
  for (const contaId of new Set(destinatarios)) {
    notificacoes.gravar(ctx, {
      id: ctx.gerarId(),
      contaId,
      tipo: dados.tipo,
      texto: dados.texto,
      destino: dados.destino,
      lida: false,
      criadaEm,
      lidaEm: null,
    })
  }
}

/** US 139: Envio recebido pela Equipe → Profissional de Referência e Matriciadores ativos da Equipe. */
export function notificarEnvioRecebido(ctx: Contexto, caso: Caso): void {
  const ubs = nomeDaUbs(ctx, caso.ubsId)
  emitirParaContas(ctx, contasAtivasDaEquipe(ctx, caso.solicitacao.identificacao.equipeId), {
    tipo: 'ENVIO_RECEBIDO',
    texto: `Nova solicitação recebida de ${ubs}: Caso ${rotuloDoCaso(ctx, caso)}.`,
    destino: `/equipe/casos/${caso.id}`,
  })
}

/** US 139: resposta da UBS a pedido de informações → Equipe ativa do Caso. */
export function notificarRespostaInformacoes(ctx: Contexto, caso: Caso): void {
  const ubs = nomeDaUbs(ctx, caso.ubsId)
  emitirParaContas(ctx, contasAtivasDaEquipe(ctx, caso.solicitacao.identificacao.equipeId), {
    tipo: 'RESPOSTA_INFORMACOES',
    texto: `${ubs} respondeu ao pedido de informações do Caso ${rotuloDoCaso(ctx, caso)}.`,
    destino: `/equipe/casos/${caso.id}`,
  })
}

/** US 140: pedido de informações da Equipe → Profissionais ativos da UBS do Caso. */
export function notificarPedidoDeInformacoes(ctx: Contexto, caso: Caso): void {
  const caps = nomeDoCaps(ctx, caso.solicitacao.identificacao.equipeId)
  emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
    tipo: 'PEDIDO_DE_INFORMACOES',
    texto: `${caps} pediu informações adicionais sobre o Caso ${rotuloDoCaso(ctx, caso)}.`,
    destino: `/solicitacoes/${caso.id}/caso`,
  })
}

/** US 140: Devolução pela Equipe → Profissionais ativos da UBS do Caso. */
export function notificarDevolucao(ctx: Contexto, caso: Caso): void {
  const caps = nomeDoCaps(ctx, caso.solicitacao.identificacao.equipeId)
  emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
    tipo: 'DEVOLUCAO',
    texto: `${caps} fez a Devolução do Caso ${rotuloDoCaso(ctx, caso)}, com orientações à UBS.`,
    destino: `/solicitacoes/${caso.id}/caso`,
  })
}

/** US 140: conclusão do Caso → Profissionais ativos da UBS do Caso. */
export function notificarConclusao(ctx: Contexto, caso: Caso): void {
  const caps = nomeDoCaps(ctx, caso.solicitacao.identificacao.equipeId)
  emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
    tipo: 'CASO_CONCLUIDO',
    texto: `${caps} concluiu o Caso ${rotuloDoCaso(ctx, caso)}.`,
    destino: `/solicitacoes/${caso.id}/caso`,
  })
}

/** US 140, 141: nova Reunião agendada → UBS do Caso (agendamento) e Matriciadores da composição (inclusão). */
export function notificarNovaReuniaoAgendada(ctx: Contexto, reuniao: Reuniao, caso: Caso): void {
  const caps = nomeDoCaps(ctx, reuniao.equipeId)
  const data = dataParaExibir(reuniao.data)
  const horarioDoCaso = reuniao.casos.find((item) => item.casoId === caso.id)?.horario ?? reuniao.inicio

  emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
    tipo: 'CASO_AGENDADO',
    texto: `Reunião de matriciamento agendada para o Caso ${rotuloDoCaso(ctx, caso)} em ${data} às ${horarioDoCaso} (${caps}).`,
    destino: `/solicitacoes/${caso.id}/caso`,
  })
  emitirParaContas(ctx, contasAtivasDaComposicao(ctx, reuniao.composicao), {
    tipo: 'INCLUIDO_NA_COMPOSICAO',
    texto: `Você foi incluído(a) na composição da Reunião de ${data} às ${reuniao.inicio} (${caps}).`,
    destino: `/agenda/${reuniao.id}`,
  })
}

/** US 140, 141: Caso incluído em Reunião agendada → UBS do Caso incluído e Matriciadores da composição. */
export function notificarCasoIncluidoNaReuniao(ctx: Contexto, reuniao: Reuniao, caso: Caso): void {
  const caps = nomeDoCaps(ctx, reuniao.equipeId)
  const data = dataParaExibir(reuniao.data)
  const horarioDoCaso = reuniao.casos.find((item) => item.casoId === caso.id)?.horario ?? reuniao.inicio

  emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
    tipo: 'CASO_AGENDADO',
    texto: `Reunião de matriciamento agendada para o Caso ${rotuloDoCaso(ctx, caso)} em ${data} às ${horarioDoCaso} (${caps}).`,
    destino: `/solicitacoes/${caso.id}/caso`,
  })
  emitirParaContas(ctx, contasAtivasDaComposicao(ctx, reuniao.composicao), {
    tipo: 'CASO_INCLUIDO_NA_REUNIAO',
    texto: `O Caso ${rotuloDoCaso(ctx, caso)} foi incluído na Reunião de ${data} às ${reuniao.inicio} (${caps}).`,
    destino: `/agenda/${reuniao.id}`,
  })
}

/** US 141: alteração de composição → somente Matriciadores novos incluídos na composição. */
export function notificarAlteracaoDeComposicao(
  ctx: Contexto,
  reuniao: Reuniao,
  composicaoAnterior: readonly string[],
): void {
  const anteriores = new Set(composicaoAnterior)
  const novos = reuniao.composicao.filter((contaId) => !anteriores.has(contaId))
  if (novos.length === 0) return
  const caps = nomeDoCaps(ctx, reuniao.equipeId)
  const data = dataParaExibir(reuniao.data)
  emitirParaContas(ctx, contasAtivasDaComposicao(ctx, novos), {
    tipo: 'INCLUIDO_NA_COMPOSICAO',
    texto: `Você foi incluído(a) na composição da Reunião de ${data} às ${reuniao.inicio} (${caps}).`,
    destino: `/agenda/${reuniao.id}`,
  })
}

/** US 140: alteração de horário/duração de um Caso → Profissionais ativos da UBS daquele Caso. */
export function notificarHorarioDoCasoAlterado(ctx: Contexto, reuniao: Reuniao, casoId: string): void {
  const caso = casos.obter(ctx, casoId)
  const item = reuniao.casos.find((c) => c.casoId === casoId)
  if (!caso || !item) return
  const data = dataParaExibir(reuniao.data)
  emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
    tipo: 'HORARIO_DO_CASO_ALTERADO',
    texto: `O horário do Caso ${rotuloDoCaso(ctx, caso)} na Reunião de ${data} foi alterado para ${item.horario} (${item.duracaoEmMinutos} min).`,
    destino: `/solicitacoes/${caso.id}/caso`,
  })
}

/**
 * US 140, 141: reagendamento da Reunião → cada UBS afetada recebe notificação apenas sobre o(s)
 * seu(s) Caso(s) (privacidade entre Casos), e Matriciadores da composição recebem o reagendamento.
 */
export function notificarReuniaoReagendada(ctx: Contexto, reuniao: Reuniao, dataAnterior: string): void {
  const caps = nomeDoCaps(ctx, reuniao.equipeId)
  const de = dataParaExibir(dataAnterior)
  const para = dataParaExibir(reuniao.data)

  for (const item of reuniao.casos) {
    const caso = casos.obter(ctx, item.casoId)
    if (!caso) continue
    emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
      tipo: 'REUNIAO_REAGENDADA',
      texto: `A Reunião do Caso ${rotuloDoCaso(ctx, caso)} foi reagendada de ${de} para ${para} às ${item.horario}.`,
      destino: `/solicitacoes/${caso.id}/caso`,
    })
  }
  emitirParaContas(ctx, contasAtivasDaComposicao(ctx, reuniao.composicao), {
    tipo: 'REUNIAO_REAGENDADA',
    texto: `A Reunião de ${de} (${caps}) foi reagendada para ${para} às ${reuniao.inicio}.`,
    destino: `/agenda/${reuniao.id}`,
  })
}

/** US 140, 141: retirada de Caso da Reunião (e cancelamento se era o único Caso). */
export function notificarCasoRetiradoDaReuniao(
  ctx: Contexto,
  reuniaoAntes: Reuniao,
  reuniaoDepois: Reuniao,
  caso: Caso,
): void {
  const caps = nomeDoCaps(ctx, reuniaoAntes.equipeId)
  const data = dataParaExibir(reuniaoAntes.data)
  const cancelada = reuniaoDepois.estado === 'CANCELADA'

  emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
    tipo: 'CASO_RETIRADO_DA_REUNIAO',
    texto: cancelada
      ? `O Caso ${rotuloDoCaso(ctx, caso)} foi retirado da Reunião de ${data} e a Reunião foi cancelada; o Caso voltou à Análise.`
      : `O Caso ${rotuloDoCaso(ctx, caso)} foi retirado da Reunião de ${data} e voltou à Análise.`,
    destino: `/solicitacoes/${caso.id}/caso`,
  })
  emitirParaContas(ctx, contasAtivasDaComposicao(ctx, reuniaoAntes.composicao), {
    tipo: cancelada ? 'REUNIAO_CANCELADA' : 'CASO_RETIRADO_DA_REUNIAO',
    texto: cancelada
      ? `O Caso ${rotuloDoCaso(ctx, caso)} foi retirado da Reunião de ${data} (${caps}) e a Reunião foi cancelada.`
      : `O Caso ${rotuloDoCaso(ctx, caso)} foi retirado da Reunião de ${data} (${caps}).`,
    destino: `/agenda/${reuniaoDepois.id}`,
  })
}

/**
 * US 140, 141: cancelamento da Reunião → cada UBS afetada recebe notificação apenas sobre o(s)
 * seu(s) Caso(s) (privacidade entre Casos), e Matriciadores da composição recebem o cancelamento.
 */
export function notificarReuniaoCancelada(ctx: Contexto, reuniaoAntes: Reuniao): void {
  const caps = nomeDoCaps(ctx, reuniaoAntes.equipeId)
  const data = dataParaExibir(reuniaoAntes.data)

  for (const item of reuniaoAntes.casos) {
    const caso = casos.obter(ctx, item.casoId)
    if (!caso) continue
    emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
      tipo: 'REUNIAO_CANCELADA',
      texto: `A Reunião de ${data} do Caso ${rotuloDoCaso(ctx, caso)} foi cancelada; o Caso voltou à Análise.`,
      destino: `/solicitacoes/${caso.id}/caso`,
    })
  }
  emitirParaContas(ctx, contasAtivasDaComposicao(ctx, reuniaoAntes.composicao), {
    tipo: 'REUNIAO_CANCELADA',
    texto: `A Reunião de ${data} às ${reuniaoAntes.inicio} (${caps}) foi cancelada.`,
    destino: `/agenda/${reuniaoAntes.id}`,
  })
}

/** US 140: Caso marcado como "não discutido" → Profissionais ativos da UBS do Caso. */
export function notificarCasoNaoDiscutido(ctx: Contexto, reuniao: Reuniao, caso: Caso): void {
  const data = dataParaExibir(reuniao.data)
  emitirParaContas(ctx, contasAtivasDaUbs(ctx, caso.ubsId), {
    tipo: 'CASO_NAO_DISCUTIDO',
    texto: `O Caso ${rotuloDoCaso(ctx, caso)} foi marcado como não discutido na Reunião de ${data} e voltou à Análise.`,
    destino: `/solicitacoes/${caso.id}/caso`,
  })
}
