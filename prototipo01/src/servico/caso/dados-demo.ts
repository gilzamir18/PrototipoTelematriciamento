import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { completarSolicitacao } from './etapas'
import { transicionar, type AcaoDoCaso, type MotivoDaConclusao } from './maquina-de-estados'
import { casos, type EventoDoCaso, type Identificacao, type Solicitacao } from './repositorio'

/**
 * Casos em RASCUNHO (pré-matriciamento), com IDs `caso-rascunho-<usuário>`:
 * - UBS Santa Esperança: um da eSF Ipê (Juliana Souza) com as etapas 1 a 5 completas e a 6 sem a
 *   confirmação, para mostrar o resumo (US 52), e um da eSF Jacarandá (Renato Farias) com a etapa 1
 *   pela metade, para mostrar que a colega de outra eSF continua (US 54);
 * - UBS Centro: um da eSF Aroeira (Luana Prado), que a UBS Santa Esperança não vê.
 *
 * Casos ENVIADOS (US 63, 64), com IDs `caso-enviado-<usuário>`, da UBS Santa Esperança: um ao CAPS
 * Geral Norte (`MAT-<ano>-0157`, ontem às 12h24) e um ao CAPS i Norte (`MAT-<ano>-0156`, há 3 dias). O próximo
 * Envio recebe o `0158`, como no mockup.
 *
 * Casos nos estados seguintes (US 65), com IDs `caso-<estado>-<usuário>`, da UBS Santa Esperança e
 * protocolos `0150` a `0155`, para a tela inicial e o acompanhamento da UBS mostrarem todos os
 * rótulos: Em análise, Aguardando sua resposta, Reunião agendada, Em acompanhamento, Concluída e
 * Devolvida. O histórico passa pela máquina de estados, ação por ação. A pergunta da Equipe, a
 * Reunião, os Encaminhamentos e as orientações chegam com os tickets da Análise, da Reunião e do
 * Acompanhamento, que completam estes Casos nos seus próprios dados de demonstração.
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
  /** Ações da máquina de estados depois do Envio, em ordem, com quem e há quantos dias. */
  andamento?: { acao: AcaoDoCaso; dias: number; contaId: string }[]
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

const JULIANA = 'conta-juliana-souza'
const RENATO = 'conta-renato-farias'

/** Casos da UBS Santa Esperança depois do Envio, um em cada estado seguinte (US 65). */
const EM_ANDAMENTO: Rascunho[] = [
  {
    id: 'caso-em-analise-maria',
    ubsId: 'ubs-santa-esperanca',
    contaId: RENATO,
    dias: 7,
    envio: { dias: 6, sequencial: 155 },
    andamento: [{ acao: 'ABRIR_PELA_EQUIPE', dias: 5, contaId: 'conta-ana-lima' }],
    identificacao: {
      esfId: 'esf-jacaranda',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-maria-santos-2',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: 'MEDIO',
      naturezaDoApoio: ['ASSISTENCIAL'],
      motivo: 'Usuária de 38 anos com crises de pânico recorrentes e idas frequentes à UPA. A equipe pede apoio para o manejo.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 38 anos, operadora de caixa, mora com o companheiro e uma filha de 12 anos.',
        familia: 'Companheiro presente e preocupado; a filha tem medo quando a mãe passa mal.',
        ambiente: 'Trabalha em supermercado movimentado, onde começaram as crises.',
        problemaNasPalavrasDaPessoa: '"Parece que vou morrer: o coração dispara e falta o ar."',
        problemaNaVisaoFamiliar: 'O companheiro acha que é "coisa do coração" e quer exames.',
        problemaNaOpiniaoDaEsf: 'Transtorno de pânico, sem causa clínica nos exames feitos.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 180),
        fatorDesencadeante: 'Assalto no trabalho, há cerca de 6 meses.',
        manifestacoesSintomaticas: 'Taquicardia, falta de ar, medo de sair de casa e de voltar ao trabalho.',
        evolucao: 'Crises semanais no último mês; afastada do trabalho há 15 dias.',
        intervencoesRealizadas: 'Eletrocardiograma normal, consultas médicas e orientações de respiração.',
        compartilhamento: 'Discutido na reunião da eSF.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Companheiro (40 anos) e filha (12 anos).',
        redeDeApoio: 'Companheiro, irmã que mora perto e a ACS.',
        condicoesDoTerritorio: 'Bairro com transporte e comércio; assaltos frequentes no centro.',
        fatoresDeProtecaoERisco: 'Proteção: apoio do companheiro. Risco: afastamento prolongado do trabalho.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe precisa de apoio para iniciar o tratamento e evitar as idas à UPA.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'MANEJO_DE_CRISE'],
        outraNecessidade: '',
        objetivos: 'Definir o tratamento e o plano para as crises.',
        impactos: '',
        sintese: 'Crises de pânico após assalto no trabalho',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-aguardando-francisca',
    ubsId: 'ubs-santa-esperanca',
    contaId: JULIANA,
    dias: 11,
    envio: { dias: 10, sequencial: 154 },
    andamento: [
      { acao: 'ABRIR_PELA_EQUIPE', dias: 9, contaId: 'conta-carlos-gomes' },
      { acao: 'SOLICITAR_INFORMACOES', dias: 8, contaId: 'conta-carlos-gomes' },
    ],
    identificacao: {
      esfId: 'esf-ipe',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-francisca-oliveira',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: 'MEDIO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO', 'ASSISTENCIAL'],
      motivo: 'Idosa com esquecimento progressivo e humor deprimido. A equipe quer apoio para diferenciar demência de depressão.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 68 anos, viúva, aposentada, mora com a filha.',
        familia: 'A filha é a cuidadora principal e trabalha fora meio período.',
        ambiente: 'Casa térrea, perto da UBS e da igreja.',
        problemaNasPalavrasDaPessoa: '"Eu esqueço tudo e fico triste sem saber por quê."',
        problemaNaVisaoFamiliar: 'A filha percebe a mãe mais esquecida e chorosa desde o ano passado.',
        problemaNaOpiniaoDaEsf: 'Dúvida entre quadro demencial inicial e depressão no idoso.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 400),
        fatorDesencadeante: 'Sem fator claro; piora depois de uma queda em casa.',
        manifestacoesSintomaticas: 'Esquecimento de fatos recentes, choro fácil e perda de interesse.',
        evolucao: 'Piora lenta e contínua ao longo de um ano.',
        intervencoesRealizadas: 'Exames laboratoriais, rastreio cognitivo e visitas da ACS.',
        compartilhamento: 'Ainda não discutido fora da eSF.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Mora com a filha (45 anos) e o neto (20 anos).',
        redeDeApoio: 'Filha, neto, vizinhas e o grupo da igreja.',
        condicoesDoTerritorio: 'Rua calçada, perto de serviços; território tranquilo.',
        fatoresDeProtecaoERisco: '',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe tem dúvida diagnóstica e quer orientar a família sobre os cuidados.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'ORIENTACOES_TECNICO_PEDAGOGICAS'],
        outraNecessidade: '',
        objetivos: 'Esclarecer o diagnóstico e orientar a família e a equipe.',
        impactos: '',
        sintese: 'Esquecimento e humor deprimido em idosa',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-reuniao-antonio',
    ubsId: 'ubs-santa-esperanca',
    contaId: RENATO,
    dias: 15,
    envio: { dias: 14, sequencial: 153 },
    andamento: [
      { acao: 'ABRIR_PELA_EQUIPE', dias: 13, contaId: 'conta-fernanda-dias' },
      { acao: 'AGENDAR', dias: 12, contaId: 'conta-helena-vasconcelos' },
    ],
    identificacao: {
      esfId: 'esf-jacaranda',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-antonio-pereira',
      equipeId: 'equipe-caps-ad-norte',
      classificacaoDeRisco: 'ALTO',
      naturezaDoApoio: ['ASSISTENCIAL'],
      motivo: 'Usuário com uso diário de álcool e episódios de agressividade em casa. A equipe pede apoio para a abordagem.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Homem de 42 anos, pedreiro, trabalha por diária.',
        familia: 'Mora com a esposa e dois filhos adolescentes; a esposa relata medo.',
        ambiente: 'Bar na esquina de casa, frequentado todos os dias.',
        problemaNasPalavrasDaPessoa: '"Eu bebo porque o trabalho é pesado, mas paro quando quiser."',
        problemaNaVisaoFamiliar: 'A esposa diz que ele fica agressivo quando bebe.',
        problemaNaOpiniaoDaEsf: 'Uso nocivo de álcool com risco para a família.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 900),
        fatorDesencadeante: 'Desemprego há 3 anos.',
        manifestacoesSintomaticas: 'Consumo diário, tremores pela manhã e discussões em casa.',
        evolucao: 'Aumento do consumo no último ano.',
        intervencoesRealizadas: 'Consultas médicas e conversa da ACS com a família.',
        compartilhamento: 'Discutido com a assistente social do CRAS.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Esposa (40 anos) e filhos (14 e 16 anos).',
        redeDeApoio: 'Irmão, igreja e o CRAS.',
        condicoesDoTerritorio: 'Muitos bares e pouca opção de lazer.',
        fatoresDeProtecaoERisco: 'Risco: violência doméstica. Proteção: vínculo com o irmão.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe vê risco para a família e precisa de apoio do CAPS AD.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'ARTICULACAO_COM_A_RAPS'],
        outraNecessidade: '',
        objetivos: 'Construir a abordagem do uso de álcool e a proteção da família.',
        impactos: 'A ACS evita visitas quando ele está em casa.',
        sintese: 'Uso de álcool com agressividade em casa',
      },
      participacao: {
        participacaoDaPessoa: 'PARCIALMENTE',
        participacaoDaFamilia: 'SIM',
        observacoes: '',
        confirmacao: true,
      },
    }),
  },
  {
    id: 'caso-acompanhamento-joao',
    ubsId: 'ubs-santa-esperanca',
    contaId: RENATO,
    dias: 40,
    envio: { dias: 39, sequencial: 152 },
    andamento: [
      { acao: 'ABRIR_PELA_EQUIPE', dias: 38, contaId: 'conta-isabela-castro' },
      { acao: 'AGENDAR', dias: 37, contaId: 'conta-marcos-pacheco' },
      { acao: 'ENCERRAR_NA_REUNIAO', dias: 30, contaId: 'conta-marcos-pacheco' },
    ],
    identificacao: {
      esfId: 'esf-jacaranda',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-joao-almeida',
      equipeId: 'equipe-caps-i-norte',
      classificacaoDeRisco: 'MEDIO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO'],
      motivo: 'Adolescente com faltas à escola e dificuldade de concentração. A equipe pede orientação para o acompanhamento.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Adolescente de 15 anos, no 9º ano.',
        familia: 'Mora com a mãe e o padrasto.',
        ambiente: 'Escola estadual do bairro.',
        problemaNasPalavrasDaPessoa: '"Não consigo prestar atenção na aula."',
        problemaNaVisaoFamiliar: 'A mãe acha que é preguiça.',
        problemaNaOpiniaoDaEsf: 'Dificuldade de atenção a investigar, com repercussão escolar.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 200),
        fatorDesencadeante: 'Mudança de escola.',
        manifestacoesSintomaticas: 'Desatenção, faltas e notas baixas.',
        evolucao: 'Estável, com piora nas provas.',
        intervencoesRealizadas: 'Consulta médica e contato com a coordenação da escola.',
        compartilhamento: 'Discutido com a escola.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Mãe (38 anos), padrasto (42 anos) e o adolescente.',
        redeDeApoio: 'Avó materna e a escola.',
        condicoesDoTerritorio: 'Área urbana com poucas opções de lazer.',
        fatoresDeProtecaoERisco: '',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe quer apoio para orientar a escola e a família.',
        necessidadesDeApoio: ['ORIENTACOES_TECNICO_PEDAGOGICAS', 'PLANO_DE_CUIDADO'],
        outraNecessidade: '',
        objetivos: 'Definir o plano de cuidado com a escola.',
        impactos: '',
        sintese: 'Desatenção e faltas escolares na adolescência',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-concluido-raimunda',
    ubsId: 'ubs-santa-esperanca',
    contaId: JULIANA,
    dias: 120,
    envio: { dias: 119, sequencial: 151 },
    andamento: [
      { acao: 'ABRIR_PELA_EQUIPE', dias: 118, contaId: 'conta-ana-lima' },
      { acao: 'AGENDAR', dias: 117, contaId: 'conta-carlos-gomes' },
      { acao: 'ENCERRAR_NA_REUNIAO', dias: 110, contaId: 'conta-ana-lima' },
      { acao: 'CONCLUIR', dias: 60, contaId: 'conta-carlos-gomes' },
    ],
    identificacao: {
      esfId: 'esf-ipe',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-raimunda-costa',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: 'BAIXO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO'],
      motivo: 'Usuária com insônia e uso prolongado de benzodiazepínico. A equipe pede apoio para a retirada gradual.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 55 anos, costureira aposentada.',
        familia: 'Marido e duas filhas adultas.',
        ambiente: 'Casa própria em rua tranquila.',
        problemaNasPalavrasDaPessoa: '"Sem o remédio eu não durmo."',
        problemaNaVisaoFamiliar: 'As filhas se preocupam com o uso do remédio há anos.',
        problemaNaOpiniaoDaEsf: 'Dependência de benzodiazepínico; precisa de plano de retirada.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 1500),
        fatorDesencadeante: 'Prescrição antiga, renovada sem revisão.',
        manifestacoesSintomaticas: 'Insônia sem o remédio e sonolência durante o dia.',
        evolucao: 'Estável, com uso diário há 4 anos.',
        intervencoesRealizadas: 'Orientação sobre higiene do sono.',
        compartilhamento: 'Discutido na reunião da eSF.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Marido (60 anos); filhas em outro município.',
        redeDeApoio: 'Marido, vizinha e o grupo de idosas.',
        condicoesDoTerritorio: 'Área urbana tranquila.',
        fatoresDeProtecaoERisco: '',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe quer apoio técnico para a retirada gradual com segurança.',
        necessidadesDeApoio: ['ORIENTACOES_TECNICO_PEDAGOGICAS'],
        outraNecessidade: '',
        objetivos: 'Construir o plano de retirada gradual do benzodiazepínico.',
        impactos: '',
        sintese: 'Retirada gradual de benzodiazepínico',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'NAO', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-devolvido-maria',
    ubsId: 'ubs-santa-esperanca',
    contaId: JULIANA,
    dias: 25,
    envio: { dias: 24, sequencial: 150 },
    andamento: [
      { acao: 'ABRIR_PELA_EQUIPE', dias: 23, contaId: 'conta-fernanda-dias' },
      { acao: 'DEVOLVER', dias: 22, contaId: 'conta-helena-vasconcelos' },
    ],
    identificacao: {
      esfId: 'esf-ipe',
      dataDaSolicitacao: null,
      usuarioSusId: 'usuario-maria-santos',
      equipeId: 'equipe-caps-ad-norte',
      classificacaoDeRisco: 'BAIXO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO'],
      motivo: 'Dúvidas da equipe sobre como abordar o uso de álcool nas consultas de rotina.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 32 anos, desempregada.',
        familia: 'Mora com a mãe e dois filhos.',
        ambiente: 'Bairro com fácil acesso a álcool.',
        problemaNasPalavrasDaPessoa: '"Bebo só no fim de semana."',
        problemaNaVisaoFamiliar: 'A mãe acha que a filha bebe demais.',
        problemaNaOpiniaoDaEsf: 'Uso de álcool a avaliar; a equipe não sabe como abordar.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 100),
        fatorDesencadeante: 'Separação conjugal.',
        manifestacoesSintomaticas: 'Consumo nos fins de semana e tristeza.',
        evolucao: 'Estável.',
        intervencoesRealizadas: 'Consulta de enfermagem.',
        compartilhamento: 'Não compartilhado.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Mãe (58 anos) e filhos (6 e 10 anos).',
        redeDeApoio: 'Mãe e igreja.',
        condicoesDoTerritorio: 'Área de vulnerabilidade.',
        fatoresDeProtecaoERisco: '',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe quer orientação para abordar o tema nas consultas.',
        necessidadesDeApoio: ['ORIENTACOES_TECNICO_PEDAGOGICAS'],
        outraNecessidade: '',
        objetivos: 'Qualificar a abordagem do uso de álcool na APS.',
        impactos: '',
        sintese: 'Abordagem do uso de álcool na consulta de rotina',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'NAO', observacoes: '', confirmacao: true },
    }),
  },
]

function carregarRascunho(ctx: Contexto, rascunho: Rascunho) {
  const { id, ubsId, contaId, dias, identificacao, etapas, envio } = rascunho
  const { historico, motivoDaConclusao } = percorrer(ctx, rascunho)
  const ultimo = historico[historico.length - 1]
  casos.gravar(ctx, {
    id,
    estado: ultimo.para,
    motivoDaConclusao,
    ubsId,
    protocolo: envio ? `MAT-${hoje(ctx, envio.dias).slice(0, 4)}-${String(envio.sequencial).padStart(4, '0')}` : null,
    solicitacao: completarSolicitacao({
      identificacao: { ...identificacao, dataDaSolicitacao: hoje(ctx, dias) },
      ...etapas?.(ctx),
    }),
    historico,
    criadoEm: historico[0].em,
    criadoPor: contaId,
    alteradoEm: ultimo.em,
    alteradoPor: ultimo.contaId,
  })
}

/** O histórico do Caso, da criação ao estado atual, conferido ação por ação pela máquina de estados. */
function percorrer(ctx: Contexto, { id, contaId, dias, envio, andamento = [] }: Rascunho) {
  const passos = [
    { acao: 'CRIAR_SOLICITACAO' as const, dias, contaId },
    ...(envio ? [{ acao: 'ENVIAR' as const, dias: envio.dias, contaId }, ...andamento] : []),
  ]
  const historico: EventoDoCaso[] = []
  let motivoDaConclusao: MotivoDaConclusao | null = null
  for (const passo of passos) {
    const de = historico.at(-1)?.para ?? null
    const transicao = transicionar(de, passo.acao)
    if (!transicao.ok) throw new Error(`Dados de demonstração do Caso ${id}: ${transicao.erro.mensagem}`)
    const { para, motivo } = transicao.dados
    historico.push({ acao: passo.acao, de, para, contaId: passo.contaId, em: diasAtras(ctx, passo.dias) })
    motivoDaConclusao = motivo ?? motivoDaConclusao
  }
  return { historico, motivoDaConclusao }
}

export const dadosDemo = definirDadosDemo({
  ordem: 50,
  versao: 4,
  carregar(ctx) {
    for (const rascunho of [...RASCUNHOS, ...EM_ANDAMENTO]) carregarRascunho(ctx, rascunho)
  },
})
