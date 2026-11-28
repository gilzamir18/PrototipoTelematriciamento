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
 *
 * Casos ENVIADOS (US 63, 64), com IDs `caso-enviado-<usuário>`, da UBS Santa Esperança: um ao CAPS
 * Geral Norte (`MAT-<ano>-0157`, ontem às 12h24) e um ao CAPS i Norte (`MAT-<ano>-0156`, há 3 dias). O próximo
 * Envio recebe o `0158`, como no mockup. Os estados seguintes chegam com a Análise e a Reunião.
 */
interface Rascunho {
  id: string
  ubsId: string
  contaId: string
  dias: number
  identificacao: Identificacao
  /** Etapas 2 a 6; as ausentes ficam vazias. `inicioDoProblema` vem em dias atrás. */
  etapas?: (ctx: Contexto) => Partial<Omit<Solicitacao, 'identificacao'>>
  /** Só nos Casos ENVIADOS: há quantos dias e o sequencial do protocolo no ano do Envio. */
  envio?: { dias: number; sequencial: number }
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
  {
    id: 'caso-enviado-raimunda',
    ubsId: 'ubs-santa-esperanca',
    contaId: 'conta-juliana-souza',
    dias: 4,
    envio: { dias: 0.9, sequencial: 157 },
    identificacao: {
      esfId: 'esf-ipe',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-raimunda-costa',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: 'ALTO',
      naturezaDoApoio: ['ASSISTENCIAL'],
      motivo:
        'Usuária de 55 anos com intensificação de sintomas ansiosos, isolamento e uso irregular da medicação. A equipe pede apoio para revisar o manejo e construir o PTS.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 55 anos, costureira aposentada, mora sozinha desde a morte do marido.',
        familia: 'Duas filhas que moram em outro município e telefonam uma vez por semana.',
        ambiente: 'Casa própria em rua tranquila; deixou de frequentar o grupo de idosas do bairro.',
        problemaNasPalavrasDaPessoa: '"Sinto um aperto no peito o dia inteiro e não tenho vontade de sair de casa."',
        problemaNaVisaoFamiliar: 'As filhas acham que a mãe está "nervosa demais" e esquecendo os remédios.',
        problemaNaOpiniaoDaEsf: 'Transtorno de ansiedade com piora após o luto; adesão irregular à sertralina.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 300),
        fatorDesencadeante: 'Morte do marido, há cerca de 10 meses.',
        manifestacoesSintomaticas: 'Ansiedade, insônia, isolamento e duas idas à UPA com crise de ansiedade.',
        evolucao: 'Piora nos últimos 2 meses, com faltas às consultas.',
        intervencoesRealizadas: 'Sertralina 50 mg, consultas de enfermagem e visitas da ACS.',
        compartilhamento: 'Discutido na reunião da eSF; ainda não discutido com o CAPS.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Mora sozinha; filhas adultas em outro município.',
        redeDeApoio: 'Vizinha próxima, a ACS e o grupo de idosas do bairro.',
        condicoesDoTerritorio: 'Área urbana com saneamento e transporte; violência baixa.',
        fatoresDeProtecaoERisco: 'Proteção: vínculo com a ACS. Risco: isolamento social.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe vê sofrimento importante ligado ao luto e dificuldade de adesão ao tratamento.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'CONSTRUCAO_DO_PTS', 'MANEJO_DE_CRISE'],
        outraNecessidade: '',
        objetivos: 'Revisar o manejo clínico e construir o PTS com seguimento compartilhado.',
        impactos: '',
        sintese: 'Usuária com ansiedade e luto; foco na adesão ao tratamento e na rede de apoio.',
      },
      participacao: {
        participacaoDaPessoa: 'SIM',
        participacaoDaFamilia: 'SIM',
        observacoes: '',
        confirmacao: true,
      },
    }),
  },
  {
    id: 'caso-enviado-joao',
    ubsId: 'ubs-santa-esperanca',
    contaId: 'conta-renato-farias',
    dias: 5,
    envio: { dias: 3, sequencial: 156 },
    identificacao: {
      esfId: 'esf-jacaranda',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-joao-almeida',
      equipeId: 'equipe-caps-i-norte',
      classificacaoDeRisco: 'MEDIO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO', 'ASSISTENCIAL'],
      motivo: 'Adolescente de 15 anos com queda no rendimento escolar, irritabilidade e conflitos em casa.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Adolescente de 15 anos, cursa o 9º ano e passa a maior parte do dia no celular.',
        familia: 'Mora com a mãe e o padrasto; conflitos frequentes com o padrasto.',
        ambiente: 'Bairro com poucas opções de lazer para adolescentes.',
        problemaNasPalavrasDaPessoa: '"Ninguém me entende em casa."',
        problemaNaVisaoFamiliar: 'A mãe diz que o filho "mudou muito" e não quer mais sair do quarto.',
        problemaNaOpiniaoDaEsf: 'Possível quadro depressivo na adolescência; precisa de avaliação compartilhada.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 120),
        fatorDesencadeante: 'Mudança de escola e entrada do padrasto na casa.',
        manifestacoesSintomaticas: 'Irritabilidade, isolamento, queda nas notas e sono desregulado.',
        evolucao: 'Piora gradual; a escola chamou a mãe duas vezes no último mês.',
        intervencoesRealizadas: 'Consulta médica, escuta pela enfermeira e contato com a escola.',
        compartilhamento: 'Discutido com a coordenação da escola.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Mãe (38 anos), padrasto (42 anos) e o adolescente.',
        redeDeApoio: 'Avó materna, escola e a ACS.',
        condicoesDoTerritorio: 'Área urbana com tráfico de drogas próximo à escola.',
        fatoresDeProtecaoERisco: '',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe tem dúvidas sobre a conduta e quer apoio para abordar a família.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'ORIENTACOES_TECNICO_PEDAGOGICAS'],
        outraNecessidade: '',
        objetivos: 'Definir a conduta e qualificar a equipe para o cuidado de adolescentes.',
        impactos: '',
        sintese: 'Adolescente com sinais depressivos e conflito familiar; foco na abordagem familiar.',
      },
      participacao: {
        participacaoDaPessoa: 'PARCIALMENTE',
        participacaoDaFamilia: 'SIM',
        observacoes: 'A mãe pede horário depois das 16h.',
        confirmacao: true,
      },
    }),
  },
]

function carregarRascunho(ctx: Contexto, { id, ubsId, contaId, dias, identificacao, etapas, envio }: Rascunho) {
  const em = diasAtras(ctx, dias)
  const enviadoEm = envio && diasAtras(ctx, envio.dias)
  casos.gravar(ctx, {
    id,
    estado: envio ? 'ENVIADO' : 'RASCUNHO',
    motivoDaConclusao: null,
    ubsId,
    protocolo: envio ? `MAT-${hoje(ctx, envio.dias).slice(0, 4)}-${String(envio.sequencial).padStart(4, '0')}` : null,
    solicitacao: completarSolicitacao({
      identificacao: { ...identificacao, dataDaSolicitacao: hoje(ctx, dias) },
      ...etapas?.(ctx),
    }),
    historico: [
      { acao: 'CRIAR_SOLICITACAO', de: null, para: 'RASCUNHO', contaId, em },
      ...(enviadoEm ? [{ acao: 'ENVIAR' as const, de: 'RASCUNHO' as const, para: 'ENVIADO' as const, contaId, em: enviadoEm }] : []),
    ],
    criadoEm: em,
    criadoPor: contaId,
    alteradoEm: enviadoEm ?? em,
    alteradoPor: contaId,
  })
}

export const dadosDemo = definirDadosDemo({
  ordem: 50,
  versao: 3,
  carregar(ctx) {
    for (const rascunho of RASCUNHOS) carregarRascunho(ctx, rascunho)
  },
})
