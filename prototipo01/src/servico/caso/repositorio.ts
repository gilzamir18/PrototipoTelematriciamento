import { colecao } from '../nucleo/colecao'
import type { AcaoDoCaso, EstadoDoCaso, MotivoDaConclusao } from './maquina-de-estados'

export type ClassificacaoDeRisco = 'BAIXO' | 'MEDIO' | 'ALTO'

/** Grau que a Equipe de matriciamento atribui na Análise, sem alterar a Classificação de risco da UBS. */
export type ClassificacaoDaEquipe = 'BAIXA' | 'MEDIA' | 'ALTA'

export type NaturezaDoApoio = 'TECNICO_PEDAGOGICO' | 'ASSISTENCIAL'

/** Etapa 1 da Solicitação, "Identificação e solicitação" (pág. 11). Tudo pode ficar vazio no rascunho. */
export interface Identificacao {
  /** Equipe solicitante: uma eSF da UBS do Caso. */
  esfId: string | null
  /** `AAAA-MM-DD`. */
  dataDaSolicitacao: string | null
  usuarioSusId: string | null
  /** "Serviço matriciador": uma Equipe de matriciamento ativa da Região da UBS. */
  equipeId: string | null
  classificacaoDeRisco: ClassificacaoDeRisco | null
  naturezaDoApoio: NaturezaDoApoio[]
  /** Motivo do matriciamento. */
  motivo: string
}

/**
 * Etapa 2, "Contextualização do caso" (pág. 12). Os três `problema…` formam o grupo "Problema
 * apresentado no atendimento", marcado com `*`: todos são obrigatórios.
 */
export interface Contextualizacao {
  /** Informações sobre a pessoa (o Usuário do SUS). */
  pessoa: string
  /** Informações sobre a família. */
  familia: string
  /** Informações sobre o ambiente. */
  ambiente: string
  problemaNasPalavrasDaPessoa: string
  problemaNaVisaoFamiliar: string
  /** "Opinião da equipe (profissionais da UBS)": a eSF, não a Equipe de matriciamento. */
  problemaNaOpiniaoDaEsf: string
}

/** Etapa 3, "História e intervenções" (pág. 13). */
export interface HistoriaEIntervencoes {
  /** `AAAA-MM-DD`: quando começaram os sinais ou dificuldades. */
  inicioDoProblema: string | null
  fatorDesencadeante: string
  manifestacoesSintomaticas: string
  evolucao: string
  /** Intervenções biológicas ou psicossociais realizadas. */
  intervencoesRealizadas: string
  /** Compartilhamento do caso: com quem já foi discutido. */
  compartilhamento: string
}

/** Etapa 4, "Família e território" (pág. 14). Genograma e ecomapa são Anexos (área `anexo`). */
export interface FamiliaETerritorio {
  configuracaoFamiliar: string
  redeDeApoio: string
  /** Condições do território e ambiente de vida. */
  condicoesDoTerritorio: string
  /** Fatores de proteção e de risco no território (opcional). */
  fatoresDeProtecaoERisco: string
}

/** "Principais necessidades de apoio da equipe" (pág. 15). */
export type NecessidadeDeApoio =
  | 'DISCUSSAO_CLINICA'
  | 'CONSTRUCAO_DO_PTS'
  | 'PLANO_DE_CUIDADO'
  | 'ORGANIZACAO_DO_TRABALHO'
  | 'ORIENTACOES_TECNICO_PEDAGOGICAS'
  | 'MANEJO_DE_CRISE'
  | 'ARTICULACAO_COM_A_RAPS'
  | 'OUTRA'

/** Etapa 5, "Avaliação da equipe" (pág. 15): a avaliação da eSF, antes do Envio. */
export interface AvaliacaoDaEsf {
  /** "Análise da equipe sobre o caso": hipóteses e questões da eSF. */
  visaoDaEsf: string
  necessidadesDeApoio: NecessidadeDeApoio[]
  /** Texto de "Outra (especifique)"; fica vazio quando "Outra" não está marcada. */
  outraNecessidade: string
  /** Objetivos esperados com o apoio matricial. */
  objetivos: string
  /** Impactos do caso na equipe e no processo de trabalho (opcional). */
  impactos: string
  /** Síntese da situação e foco da discussão com a equipe matriciadora. */
  sintese: string
}

export type Participacao = 'SIM' | 'NAO' | 'PARCIALMENTE'

/** Etapa 6, "Participação e envio" (pág. 16). Os Anexos ficam na área `anexo`. */
export interface ParticipacaoEEnvio {
  /** A pessoa foi informada e concorda com a discussão do caso? */
  participacaoDaPessoa: Participacao | null
  /** A família ou responsável foi envolvida na construção da Solicitação? */
  participacaoDaFamilia: Participacao | null
  observacoes: string
  /** "Confirmo que as informações… são verdadeiras e autorizo o compartilhamento…". */
  confirmacao: boolean
}

/** Formulário em seis etapas no qual a UBS descreve o Caso (GLOSSARY). Pertence ao Caso. */
export interface Solicitacao {
  identificacao: Identificacao
  contextualizacao: Contextualizacao
  historia: HistoriaEIntervencoes
  familiaETerritorio: FamiliaETerritorio
  avaliacao: AvaliacaoDaEsf
  participacao: ParticipacaoEEnvio
}

/** Linha do histórico do Caso: cada ação da máquina de estados, com quem e quando. */
export interface EventoDoCaso {
  acao: AcaoDoCaso
  de: EstadoDoCaso | null
  para: EstadoDoCaso
  contaId: string
  em: string
}

/**
 * Pedido de informações (GLOSSARY): a pergunta da Equipe à UBS durante a Análise e a resposta da UBS.
 * Os pedidos ficam no Caso, um após o outro, e nunca são apagados.
 */
export interface PedidoDeInformacoes {
  pergunta: string
  /** Conta da Equipe que perguntou. */
  perguntadoPor: string
  perguntadoEm: string
  /** `null` enquanto a UBS não responder. */
  resposta: { texto: string; contaId: string; em: string } | null
}

/** Devolução (área `analise`): as orientações escritas que a Equipe deixa à UBS ao concluir sem Reunião. */
export interface Devolucao {
  orientacoes: string
  /** O Profissional de Referência que devolveu. */
  contaId: string
  em: string
}

/** Situação de um Usuário do SUS levada por uma UBS a uma Equipe de matriciamento (GLOSSARY). */
export interface Caso {
  id: string
  /** Só muda por `aplicar` (`aplicar.ts`), que consulta `TRANSICOES` (`maquina-de-estados.ts`). */
  estado: EstadoDoCaso
  /** Preenchido quando o estado é CONCLUIDO. */
  motivoDaConclusao: MotivoDaConclusao | null
  /** A Unidade de Saúde da Solicitação é a UBS da Conta que criou o Caso. */
  ubsId: string
  /** `MAT-<ano>-<0000>`, gerado no Envio. */
  protocolo: string | null
  /** Id do Caso de origem quando este Caso nasceu de "Nova solicitação a partir deste Caso" (ADR 0008). */
  casoDeOrigemId?: string | null
  solicitacao: Solicitacao
  /** Classificação da Equipe (área `analise`); ausente ou nula enquanto a Equipe não classificar. */
  classificacaoDaEquipe?: ClassificacaoDaEquipe | null
  /** Pedidos de informações da Análise, do mais antigo ao mais recente; ausente enquanto não houver. */
  pedidosDeInformacoes?: PedidoDeInformacoes[]
  /** Devolução (área `analise`); ausente ou nula enquanto o Caso não for devolvido. */
  devolucao?: Devolucao | null
  historico: EventoDoCaso[]
  criadoEm: string
  criadoPor: string
  alteradoEm: string
  alteradoPor: string
}

export const casos = colecao<Caso>('casos')
