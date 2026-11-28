import { casos } from '../caso/repositorio'
import { diasAtras, type Contexto } from '../nucleo/contexto'
import { dataParaExibir } from '../nucleo/datas'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { reunioes } from '../reuniao/repositorio'
import { rotuloDoCaso } from './emitir'
import { notificacoes, type TipoDeNotificacao } from './repositorio'

/**
 * Dados de demonstração de Notificações (ordem 90, versão 1; US 138–142):
 * coerentes com os Casos e Reuniões carregados pelas áreas anteriores, combinando notificações
 * não lidas e lidas para os Perfis do fluxo (UBS, Profissional de Referência e Matriciador).
 */
interface NotificacaoDemo {
  id: string
  contas: string[]
  tipo: TipoDeNotificacao
  texto: (ctx: Contexto) => string
  destino: string
  criadaDiasAtras: number
  lidaDiasAtras?: number
}

function rotulo(ctx: Contexto, casoId: string): string {
  const caso = casos.obter(ctx, casoId)
  if (!caso) throw new Error(`Dados de demonstração de notificações: Caso ${casoId} não encontrado.`)
  return rotuloDoCaso(ctx, caso)
}

function dataDaReuniao(ctx: Contexto, reuniaoId: string): { data: string; inicio: string } {
  const reuniao = reunioes.obter(ctx, reuniaoId)
  if (!reuniao) throw new Error(`Dados de demonstração de notificações: Reunião ${reuniaoId} não encontrada.`)
  return { data: dataParaExibir(reuniao.data), inicio: reuniao.inicio }
}

const UBS_SANTA_ESPERANCA = ['conta-juliana-souza', 'conta-renato-farias']
const UBS_CENTRO = ['conta-luana-prado', 'conta-fabio-nogueira']
const EQUIPE_CAPS_GERAL_NORTE = ['conta-carlos-gomes', 'conta-ana-lima', 'conta-tiago-rocha']

const NOTIFICACOES_DEMO: NotificacaoDemo[] = [
  // Profissionais da UBS Santa Esperança (2 não lidas + 2 lidas)
  {
    id: 'demo-ubs-se-agendado-mateus',
    contas: UBS_SANTA_ESPERANCA,
    tipo: 'CASO_AGENDADO',
    texto: (ctx) => {
      const { data } = dataDaReuniao(ctx, 'reuniao-presencial-mateus')
      return `Reunião de matriciamento agendada para o Caso ${rotulo(ctx, 'caso-reuniao-mateus')} em ${data} às 14:00 (CAPS Geral Norte).`
    },
    destino: '/solicitacoes/caso-reuniao-mateus/caso',
    criadaDiasAtras: 1,
  },
  {
    id: 'demo-ubs-se-pedido-francisca',
    contas: UBS_SANTA_ESPERANCA,
    tipo: 'PEDIDO_DE_INFORMACOES',
    texto: (ctx) => `CAPS Geral Norte pediu informações adicionais sobre o Caso ${rotulo(ctx, 'caso-aguardando-francisca')}.`,
    destino: '/solicitacoes/caso-aguardando-francisca/caso',
    criadaDiasAtras: 8,
  },
  {
    id: 'demo-ubs-se-devolucao-maria',
    contas: UBS_SANTA_ESPERANCA,
    tipo: 'DEVOLUCAO',
    texto: (ctx) => `CAPS AD Norte fez a Devolução do Caso ${rotulo(ctx, 'caso-devolvido-maria')}, com orientações à UBS.`,
    destino: '/solicitacoes/caso-devolvido-maria/caso',
    criadaDiasAtras: 22,
    lidaDiasAtras: 21,
  },
  {
    id: 'demo-ubs-se-conclusao-raimunda',
    contas: UBS_SANTA_ESPERANCA,
    tipo: 'CASO_CONCLUIDO',
    texto: (ctx) => `CAPS Geral Norte concluiu o Caso ${rotulo(ctx, 'caso-concluido-raimunda')}.`,
    destino: '/solicitacoes/caso-concluido-raimunda/caso',
    criadaDiasAtras: 60,
    lidaDiasAtras: 59,
  },

  // Equipe do CAPS Geral Norte (2 Envios recebidos não lidos)
  {
    id: 'demo-equipe-cgn-envio-raimunda',
    contas: EQUIPE_CAPS_GERAL_NORTE,
    tipo: 'ENVIO_RECEBIDO',
    texto: (ctx) => `Nova solicitação recebida de UBS Santa Esperança: Caso ${rotulo(ctx, 'caso-enviado-raimunda')}.`,
    destino: '/equipe/casos/caso-enviado-raimunda',
    criadaDiasAtras: 0.9,
  },
  {
    id: 'demo-equipe-cgn-envio-ana-paiva',
    contas: EQUIPE_CAPS_GERAL_NORTE,
    tipo: 'ENVIO_RECEBIDO',
    texto: (ctx) => `Nova solicitação recebida de UBS Centro: Caso ${rotulo(ctx, 'caso-recebido-ana-paiva')}.`,
    destino: '/equipe/casos/caso-recebido-ana-paiva',
    criadaDiasAtras: 1.5,
  },

  // Matriciadora Ana Lima na composição da Reunião de hoje do CAPS Geral Norte
  {
    id: 'demo-matriciador-ana-composicao-mateus',
    contas: ['conta-ana-lima'],
    tipo: 'INCLUIDO_NA_COMPOSICAO',
    texto: (ctx) => {
      const { data, inicio } = dataDaReuniao(ctx, 'reuniao-presencial-mateus')
      return `Você foi incluído(a) na composição da Reunião de ${data} às ${inicio} (CAPS Geral Norte).`
    },
    destino: '/agenda/reuniao-presencial-mateus',
    criadaDiasAtras: 2,
  },

  // Matriciadores do CAPS AD Norte
  {
    id: 'demo-matriciador-cadn-inclusao-cicero',
    contas: ['conta-fernanda-dias', 'conta-gustavo-pires'],
    tipo: 'CASO_INCLUIDO_NA_REUNIAO',
    texto: (ctx) => {
      const { data, inicio } = dataDaReuniao(ctx, 'reuniao-presencial-antonio')
      return `O Caso ${rotulo(ctx, 'caso-reuniao-cicero')} foi incluído na Reunião de ${data} às ${inicio} (CAPS AD Norte).`
    },
    destino: '/agenda/reuniao-presencial-antonio',
    criadaDiasAtras: 6,
  },
  {
    id: 'demo-matriciador-fernanda-cancelada-valter',
    contas: ['conta-fernanda-dias'],
    tipo: 'REUNIAO_CANCELADA',
    texto: (ctx) => {
      const { data, inicio } = dataDaReuniao(ctx, 'reuniao-remota-valter')
      return `A Reunião de ${data} às ${inicio} (CAPS AD Norte) foi cancelada.`
    },
    destino: '/agenda/reuniao-remota-valter',
    criadaDiasAtras: 3,
    lidaDiasAtras: 2.5,
  },

  // Profissionais da UBS Centro (não discutido + Reunião cancelada)
  {
    id: 'demo-ubs-centro-nao-discutido-edson',
    contas: UBS_CENTRO,
    tipo: 'CASO_NAO_DISCUTIDO',
    texto: (ctx) => {
      const { data } = dataDaReuniao(ctx, 'reuniao-realizada-claudia')
      return `O Caso ${rotulo(ctx, 'caso-nao-discutido-edson')} foi marcado como não discutido na Reunião de ${data} e voltou à Análise.`
    },
    destino: '/solicitacoes/caso-nao-discutido-edson/caso',
    criadaDiasAtras: 3,
  },
  {
    id: 'demo-ubs-centro-cancelada-valter',
    contas: UBS_CENTRO,
    tipo: 'REUNIAO_CANCELADA',
    texto: (ctx) => {
      const { data } = dataDaReuniao(ctx, 'reuniao-remota-valter')
      return `A Reunião de ${data} do Caso ${rotulo(ctx, 'caso-em-analise-valter')} foi cancelada; o Caso voltou à Análise.`
    },
    destino: '/solicitacoes/caso-em-analise-valter/caso',
    criadaDiasAtras: 3.1,
  },
]

export const dadosDemo = definirDadosDemo({
  ordem: 90,
  versao: 1,
  carregar(ctx) {
    for (const item of NOTIFICACOES_DEMO) {
      const texto = item.texto(ctx)
      const criadaEm = diasAtras(ctx, item.criadaDiasAtras)
      const lida = item.lidaDiasAtras !== undefined
      const lidaEm = item.lidaDiasAtras !== undefined ? diasAtras(ctx, item.lidaDiasAtras) : null
      for (const contaId of item.contas) {
        notificacoes.gravar(ctx, {
          id: `${item.id}-${contaId}`,
          contaId,
          tipo: item.tipo,
          texto,
          destino: item.destino,
          lida,
          criadaEm,
          lidaEm,
        })
      }
    }
  },
})
