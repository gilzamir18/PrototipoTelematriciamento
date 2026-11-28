import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { casos, type Identificacao } from './repositorio'

/**
 * Casos em RASCUNHO (pré-matriciamento), com IDs `caso-rascunho-<usuário>`:
 * - UBS Santa Esperança: um da eSF Ipê (Juliana Souza) com a etapa 1 completa e um da eSF Jacarandá
 *   (Renato Farias) pela metade, para mostrar que a colega de outra eSF continua (US 54);
 * - UBS Centro: um da eSF Aroeira (Luana Prado), que a UBS Santa Esperança não vê.
 * Os estados seguintes chegam com os tickets do Envio, da Análise e da Reunião.
 */
const RASCUNHOS: { id: string; ubsId: string; contaId: string; dias: number; identificacao: Identificacao }[] = [
  {
    id: 'caso-rascunho-maria',
    ubsId: 'ubs-santa-esperanca',
    contaId: 'conta-juliana-souza',
    dias: 2,
    identificacao: {
      esfId: 'esf-ipe',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-maria-santos',
      equipeId: 'equipe-caps-ad-norte',
      classificacaoDeRisco: 'ALTO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO', 'ASSISTENCIAL'],
      motivo:
        'Usuária de 32 anos com uso abusivo de álcool, sintomas depressivos e faltas às consultas. A equipe pede apoio para construir estratégias de cuidado e organizar o acompanhamento compartilhado.',
    },
  },
  {
    id: 'caso-rascunho-antonio',
    ubsId: 'ubs-santa-esperanca',
    contaId: 'conta-renato-farias',
    dias: 1,
    identificacao: {
      esfId: 'esf-jacaranda',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-antonio-pereira',
      equipeId: null,
      classificacaoDeRisco: 'MEDIO',
      naturezaDoApoio: [],
      motivo: 'Usuário com insônia persistente e ansiedade após perder o emprego.',
    },
  },
  {
    id: 'caso-rascunho-francisca',
    ubsId: 'ubs-centro',
    contaId: 'conta-luana-prado',
    dias: 3,
    identificacao: {
      esfId: 'esf-aroeira',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-francisca-oliveira',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: null,
      naturezaDoApoio: ['TECNICO_PEDAGOGICO'],
      motivo: '',
    },
  },
]

function carregarRascunho(ctx: Contexto, { id, ubsId, contaId, dias, identificacao }: (typeof RASCUNHOS)[number]) {
  const em = diasAtras(ctx, dias)
  casos.gravar(ctx, {
    id,
    estado: 'RASCUNHO',
    motivoDaConclusao: null,
    ubsId,
    protocolo: null,
    solicitacao: { identificacao: { ...identificacao, dataDaSolicitacao: hoje(ctx, dias) } },
    historico: [{ acao: 'CRIAR_SOLICITACAO', de: null, para: 'RASCUNHO', contaId, em }],
    criadoEm: em,
    criadoPor: contaId,
    alteradoEm: em,
    alteradoPor: contaId,
  })
}

export const dadosDemo = definirDadosDemo({
  ordem: 50,
  versao: 1,
  carregar(ctx) {
    for (const rascunho of RASCUNHOS) carregarRascunho(ctx, rascunho)
  },
})
