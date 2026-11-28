import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { completarSolicitacao } from './etapas'
import { casos, type Identificacao, type Solicitacao } from './repositorio'

/**
 * Casos em RASCUNHO (pré-matriciamento), com IDs `caso-rascunho-<usuário>`:
 * - UBS Santa Esperança: um da eSF Ipê (Juliana Souza) com as etapas 1 a 5 completas e a 6 sem a
 *   confirmação, para mostrar o resumo (US 52), e um da eSF Jacarandá (Renato Farias) com a etapa 1
 *   pela metade, para mostrar que a colega de outra eSF continua (US 54);
 * - UBS Centro: um da eSF Aroeira (Luana Prado), que a UBS Santa Esperança não vê.
 * Os estados seguintes chegam com os tickets do Envio, da Análise e da Reunião.
 */
interface Rascunho {
  id: string
  ubsId: string
  contaId: string
  dias: number
  identificacao: Identificacao
  /** Etapas 2 a 6; as ausentes ficam vazias. `inicioDoProblema` vem em dias atrás. */
  etapas?: (ctx: Contexto) => Partial<Omit<Solicitacao, 'identificacao'>>
}

const RASCUNHOS: Rascunho[] = [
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
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa:
          'Mulher de 32 anos, desempregada há 8 meses, ensino médio completo. Relata beber diariamente desde a separação e dormir mal.',
        familia: 'Mora com a mãe e dois filhos (6 e 10 anos). A mãe ajuda nos cuidados, mas há conflitos frequentes.',
        ambiente: 'Casa própria em área com pouca iluminação e ponto de venda de drogas próximo. Frequenta a igreja do bairro.',
        problemaNasPalavrasDaPessoa: '"Eu bebo para conseguir dormir e esquecer os problemas, mas sei que está passando do ponto."',
        problemaNaVisaoFamiliar: 'A mãe acha que a filha está "sem vontade de nada" e teme pelos netos.',
        problemaNaOpiniaoDaEsf:
          'Hipótese de transtorno depressivo com uso nocivo de álcool. A equipe precisa de apoio para o manejo e para a abordagem familiar.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 240),
        fatorDesencadeante: 'Separação conjugal e perda do emprego no mesmo período.',
        manifestacoesSintomaticas: 'Tristeza, insônia, irritabilidade, isolamento e consumo diário de álcool.',
        evolucao: 'Piora nos últimos 3 meses, com faltas às consultas e episódios de embriaguez relatados pela mãe.',
        intervencoesRealizadas: 'Consultas médicas e de enfermagem, escuta qualificada pela ACS e orientação sobre o grupo de apoio.',
        compartilhamento: 'Discutido na reunião da eSF e com a eMulti; ainda não discutido com o CAPS.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Mãe (58 anos), cuidadora principal das crianças; pai das crianças ausente.',
        redeDeApoio: 'Mãe, igreja do bairro, escola das crianças e a ACS da microárea.',
        condicoesDoTerritorio: 'Área de vulnerabilidade, com violência e fácil acesso a álcool e outras drogas.',
        fatoresDeProtecaoERisco: 'Proteção: vínculo com a ACS e a igreja. Risco: oferta de álcool e conflitos familiares.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe entende que há sofrimento psíquico importante e risco para o cuidado das crianças.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'CONSTRUCAO_DO_PTS', 'MANEJO_DE_CRISE'],
        outraNecessidade: '',
        objetivos: 'Definir condutas compartilhadas, construir o PTS e qualificar a equipe para o manejo do uso de álcool.',
        impactos: 'Visitas domiciliares frequentes e preocupação da ACS com a segurança das crianças.',
        sintese: 'Usuária com uso nocivo de álcool e sintomas depressivos; foco na abordagem familiar e no plano de cuidado.',
      },
      participacao: {
        participacaoDaPessoa: 'SIM',
        participacaoDaFamilia: 'PARCIALMENTE',
        observacoes: 'A mãe pediu para participar da discussão, se possível.',
        confirmacao: false,
      },
    }),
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

function carregarRascunho(ctx: Contexto, { id, ubsId, contaId, dias, identificacao, etapas }: Rascunho) {
  const em = diasAtras(ctx, dias)
  casos.gravar(ctx, {
    id,
    estado: 'RASCUNHO',
    motivoDaConclusao: null,
    ubsId,
    protocolo: null,
    solicitacao: completarSolicitacao({
      identificacao: { ...identificacao, dataDaSolicitacao: hoje(ctx, dias) },
      ...etapas?.(ctx),
    }),
    historico: [{ acao: 'CRIAR_SOLICITACAO', de: null, para: 'RASCUNHO', contaId, em }],
    criadoEm: em,
    criadoPor: contaId,
    alteradoEm: em,
    alteradoPor: contaId,
  })
}

export const dadosDemo = definirDadosDemo({
  ordem: 50,
  versao: 2,
  carregar(ctx) {
    for (const rascunho of RASCUNHOS) carregarRascunho(ctx, rascunho)
  },
})
