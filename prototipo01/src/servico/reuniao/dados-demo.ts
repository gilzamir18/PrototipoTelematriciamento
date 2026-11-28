import { casos } from '../caso/repositorio'
import type { Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { transicionarReuniao, transicionarSituacao } from './maquina-de-estados'
import { reunioes, type Reuniao } from './repositorio'
import { errosDaReuniao, errosDoCasoNaReuniao } from './validacao'

/**
 * Reuniões de matriciamento de demonstração, com IDs `reuniao-<modalidade>-<usuário>`:
 * - uma Reunião presencial AGENDADA do CAPS AD Norte, daqui a 4 dias às 9h, com o Caso
 *   `caso-reuniao-antonio` (UBS Santa Esperança, eSF Jacarandá), que a área `caso` deixou em
 *   REUNIAO_AGENDADA; o agendamento é o mesmo do histórico do Caso (há 12 dias, por Helena
 *   Vasconcelos).
 *
 * Os registros passam pelas máquinas de estados e pelas validações do agendamento: dados que
 * quebrem uma regra param a carga com erro.
 */
function reuniaoPresencialDoAntonio(ctx: Contexto): Reuniao {
  const casoId = 'caso-reuniao-antonio'
  const caso = casos.obter(ctx, casoId)
  const agendamento = caso?.historico.find((evento) => evento.acao === 'AGENDAR')
  if (!caso || caso.estado !== 'REUNIAO_AGENDADA' || !agendamento) {
    throw new Error(`Dados de demonstração da Reunião: o Caso ${casoId} precisa estar com a Reunião agendada.`)
  }
  const reuniao = {
    equipeId: 'equipe-caps-ad-norte',
    modalidade: 'PRESENCIAL' as const,
    data: hoje(ctx, -4),
    inicio: '09:00',
    local: 'Sala de reuniões da UBS Santa Esperança',
    composicao: ['conta-fernanda-dias', 'conta-gustavo-pires'],
  }
  const doCaso = {
    horario: '09:00',
    duracaoEmMinutos: 60,
    participantes: { equipeDaUbs: true, usuario: false, familia: true, outros: null },
    objetivos:
      'Construir a abordagem do uso de álcool com o usuário, pactuar a proteção da família e definir o acompanhamento compartilhado com o CAPS AD.',
  }
  const erros = { ...errosDaReuniao(ctx, reuniao.equipeId, reuniao), ...errosDoCasoNaReuniao(reuniao, doCaso) }
  const transicao = transicionarReuniao(null, 'AGENDAR_COM_CASO')
  const situacao = transicionarSituacao(null, 'AGENDAR_COM_CASO')
  if (Object.keys(erros).length > 0 || !transicao.ok || !situacao.ok) {
    throw new Error(`Dados de demonstração da Reunião do Caso ${casoId}: ${JSON.stringify(erros)}`)
  }
  const { contaId, em } = agendamento
  return {
    id: 'reuniao-presencial-antonio',
    ...reuniao,
    estado: transicao.dados.para,
    inicioReal: null,
    fimReal: null,
    casos: [{ casoId, ...doCaso, situacao: situacao.dados, inicioReal: null, fimReal: null, incluidoEm: em, incluidoPor: contaId }],
    historico: [{ acao: 'AGENDAR_COM_CASO', de: null, para: transicao.dados.para, contaId, em, casoId }],
    criadoEm: em,
    criadoPor: contaId,
    alteradoEm: em,
    alteradoPor: contaId,
  }
}

export const dadosDemo = definirDadosDemo({
  ordem: 70,
  versao: 1,
  carregar(ctx) {
    reunioes.gravar(ctx, reuniaoPresencialDoAntonio(ctx))
  },
})
