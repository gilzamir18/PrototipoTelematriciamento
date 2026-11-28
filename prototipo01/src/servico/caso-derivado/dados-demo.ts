import { completarSolicitacao } from '../caso/etapas'
import { transicionar, type AcaoDoCaso } from '../caso/maquina-de-estados'
import { casos, type EventoDoCaso } from '../caso/repositorio'
import { diasAtras, type Contexto } from '../nucleo/contexto'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { hoje } from '../nucleo/datas'

/**
 * Dados de demonstração de Caso derivado (ADR 0008; US 134, 135, 145):
 * - `caso-derivado-claudia` (`MAT-<ano>-0132`, `EM_ANALISE`, UBS Santa Esperança, eSF Ipê →
 *   CAPS Geral Norte), aberto a partir de `caso-discutido-claudia` (`MAT-<ano>-0137`,
 *   `EM_ACOMPANHAMENTO` com encerramento indicando novo matriciamento "A definir").
 *
 * O protocolo `0132` fica abaixo dos já usados (`0133`–`0157`) para manter a sequência do próximo
 * Envio em `0158` e não repetir nenhum protocolo. O histórico passa pela máquina de estados.
 */
export const CASO_DERIVADO_DEMO_ID = 'caso-derivado-claudia'

const ORIGEM_ID = 'caso-discutido-claudia'
const JULIANA = 'conta-juliana-souza'
const ANA = 'conta-ana-lima'

export const dadosDemo = definirDadosDemo({
  ordem: 85,
  versao: 1,
  carregar(ctx: Contexto) {
    const origem = casos.obter(ctx, ORIGEM_ID)
    if (!origem) throw new Error(`Dados de demonstração de Caso derivado: origem ${ORIGEM_ID} não encontrada.`)

    const passos: { acao: AcaoDoCaso; dias: number; contaId: string }[] = [
      { acao: 'CRIAR_SOLICITACAO', dias: 2, contaId: JULIANA },
      { acao: 'ENVIAR', dias: 1.5, contaId: JULIANA },
      { acao: 'ABRIR_PELA_EQUIPE', dias: 1, contaId: ANA },
    ]
    const historico: EventoDoCaso[] = []
    for (const passo of passos) {
      const de = historico.at(-1)?.para ?? null
      const transicao = transicionar(de, passo.acao)
      if (!transicao.ok) {
        throw new Error(`Dados de demonstração de Caso derivado (${CASO_DERIVADO_DEMO_ID}): ${transicao.erro.mensagem}`)
      }
      historico.push({
        acao: passo.acao,
        de,
        para: transicao.dados.para,
        contaId: passo.contaId,
        em: diasAtras(ctx, passo.dias),
      })
    }

    const base = structuredClone(completarSolicitacao(origem.solicitacao))
    base.identificacao.dataDaSolicitacao = hoje(ctx, 2)
    base.identificacao.motivo =
      'Novo matriciamento após agravamento da sobrecarga familiar: irmã precisou viajar por 3 semanas e a usuária voltou a apresentar insônia intensa.'
    base.historia.evolucao =
      'Teve melhora inicial após a primeira Reunião, mas voltou a piorar na última semana com a ausência temporária da irmã.'
    base.avaliacao.objetivos =
      'Reavaliar o plano compartilhado, ajustar estratégias de cuidado à cuidadora e reforçar a articulação com o CRAS.'
    base.avaliacao.sintese =
      'Reavaliação do episódio depressivo e sobrecarga de cuidado após mudança temporária na rede familiar.'
    base.participacao.confirmacao = true

    const ultimo = historico[historico.length - 1]
    casos.gravar(ctx, {
      id: CASO_DERIVADO_DEMO_ID,
      estado: ultimo.para,
      motivoDaConclusao: null,
      ubsId: origem.ubsId,
      protocolo: `MAT-${hoje(ctx, 1.5).slice(0, 4)}-0132`,
      casoDeOrigemId: origem.id,
      solicitacao: base,
      classificacaoDaEquipe: null,
      pedidosDeInformacoes: [],
      devolucao: null,
      historico,
      criadoEm: historico[0].em,
      criadoPor: JULIANA,
      alteradoEm: ultimo.em,
      alteradoPor: ultimo.contaId,
    })
  },
})
