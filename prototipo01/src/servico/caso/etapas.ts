/**
 * As 6 etapas da Solicitação (págs. 11–16) e as regras de cada uma: limites de caracteres,
 * valores aceitos até no rascunho e campos obrigatórios no Envio (`*` dos mockups).
 */
import type { Contexto } from '../nucleo/contexto'
import { ehDataValida, hoje } from '../nucleo/datas'
import type {
  AvaliacaoDaEsf,
  Contextualizacao,
  FamiliaETerritorio,
  HistoriaEIntervencoes,
  Identificacao,
  NecessidadeDeApoio,
  Participacao,
  ParticipacaoEEnvio,
  Solicitacao,
} from './repositorio'

export const ETAPAS_DA_SOLICITACAO = [
  'Identificação e solicitação',
  'Contextualização do caso',
  'História e intervenções',
  'Família e território',
  'Avaliação da equipe',
  'Participação e envio',
] as const

/** Limites de caracteres dos campos de texto, como nos mockups (US 48). */
export const LIMITES_DA_SOLICITACAO = {
  motivo: 1000,
  /** Todo campo de texto das etapas 2 a 6. */
  texto: 1000,
  /** "Outra (especifique)": campo curto, sem contador no mockup. */
  outraNecessidade: 200,
} as const

/** Etapa 1: obrigatórios (`*` do mockup) que faltam, campo → mensagem. Vazio = etapa concluída. */
export function pendenciasDaIdentificacao(identificacao: Identificacao): Record<string, string> {
  const pendencias: Record<string, string> = {}
  if (!identificacao.esfId) pendencias.esfId = 'Escolha a Equipe solicitante.'
  if (!identificacao.dataDaSolicitacao) pendencias.dataDaSolicitacao = 'Informe a data da solicitação.'
  if (!identificacao.usuarioSusId) pendencias.usuarioSusId = 'Escolha ou cadastre o Usuário(a).'
  if (!identificacao.equipeId) pendencias.equipeId = 'Escolha o Serviço matriciador.'
  if (!identificacao.classificacaoDeRisco) {
    pendencias.classificacaoDeRisco = 'Escolha a Classificação de risco em saúde mental.'
  }
  if (identificacao.naturezaDoApoio.length === 0) {
    pendencias.naturezaDoApoio = 'Marque pelo menos uma Natureza do apoio solicitado.'
  }
  if (!identificacao.motivo.trim()) pendencias.motivo = 'Descreva o Motivo do matriciamento.'
  return pendencias
}

/** As etapas 2 a 6, pelo nome da propriedade na Solicitação. */
export type EtapaDaSolicitacao = Exclude<keyof Solicitacao, 'identificacao'>

export const NECESSIDADES_DE_APOIO: readonly NecessidadeDeApoio[] = [
  'DISCUSSAO_CLINICA',
  'CONSTRUCAO_DO_PTS',
  'PLANO_DE_CUIDADO',
  'ORGANIZACAO_DO_TRABALHO',
  'ORIENTACOES_TECNICO_PEDAGOGICAS',
  'MANEJO_DE_CRISE',
  'ARTICULACAO_COM_A_RAPS',
  'OUTRA',
]

const PARTICIPACOES: readonly Participacao[] = ['SIM', 'NAO', 'PARCIALMENTE']

/**
 * Um campo de uma etapa, na ordem da tela. `faltando` é a mensagem quando o campo obrigatório
 * está vazio; sem ela, o campo é opcional. `exigidoSe` torna o campo obrigatório só em certa condição.
 */
type Campo<T> = { campo: keyof T & string; rotulo: string; faltando?: string; exigidoSe?: (dados: T) => boolean } & (
  | { tipo: 'texto'; limite: number }
  | { tipo: 'data' }
  | { tipo: 'escolha'; valores: readonly string[] }
  | { tipo: 'escolhas'; valores: readonly string[] }
  | { tipo: 'confirmacao' }
)

interface RegrasDaEtapa<T> {
  vazia: T
  campos: Campo<T>[]
  /** Ajusta o que a tela mandou antes de gravar (ex.: limpa o texto de "Outra" desmarcada). */
  normalizar?: (dados: T) => T
}

const texto = <T>(campo: keyof T & string, rotulo: string, faltando?: string): Campo<T> => ({
  campo,
  rotulo,
  faltando,
  tipo: 'texto',
  limite: LIMITES_DA_SOLICITACAO.texto,
})

const CONTEXTUALIZACAO: RegrasDaEtapa<Contextualizacao> = {
  vazia: {
    pessoa: '',
    familia: '',
    ambiente: '',
    problemaNasPalavrasDaPessoa: '',
    problemaNaVisaoFamiliar: '',
    problemaNaOpiniaoDaEsf: '',
  },
  campos: [
    texto('pessoa', 'Informações sobre a pessoa', 'Descreva as Informações sobre a pessoa.'),
    texto('familia', 'Informações sobre a família', 'Descreva as Informações sobre a família.'),
    texto('ambiente', 'Informações sobre o ambiente', 'Descreva as Informações sobre o ambiente.'),
    texto(
      'problemaNasPalavrasDaPessoa',
      'Nas palavras da pessoa (usuário[a])',
      'Problema apresentado: descreva nas palavras da pessoa (usuário[a]).',
    ),
    texto('problemaNaVisaoFamiliar', 'Visão familiar', 'Problema apresentado: descreva a visão familiar.'),
    texto(
      'problemaNaOpiniaoDaEsf',
      'Opinião da equipe (profissionais da UBS)',
      'Problema apresentado: registre a opinião da equipe (profissionais da UBS).',
    ),
  ],
}

const HISTORIA: RegrasDaEtapa<HistoriaEIntervencoes> = {
  vazia: {
    inicioDoProblema: null,
    fatorDesencadeante: '',
    manifestacoesSintomaticas: '',
    evolucao: '',
    intervencoesRealizadas: '',
    compartilhamento: '',
  },
  campos: [
    { campo: 'inicioDoProblema', rotulo: 'Início do problema', faltando: 'Informe o Início do problema.', tipo: 'data' },
    texto('fatorDesencadeante', 'Fator desencadeante', 'Descreva o Fator desencadeante.'),
    texto('manifestacoesSintomaticas', 'Manifestações sintomáticas', 'Descreva as Manifestações sintomáticas.'),
    texto('evolucao', 'Evolução do problema', 'Descreva a Evolução do problema.'),
    texto(
      'intervencoesRealizadas',
      'Intervenções biológicas ou psicossociais realizadas',
      'Descreva as Intervenções biológicas ou psicossociais realizadas.',
    ),
    texto('compartilhamento', 'Compartilhamento do caso', 'Descreva o Compartilhamento do caso.'),
  ],
}

const FAMILIA_E_TERRITORIO: RegrasDaEtapa<FamiliaETerritorio> = {
  vazia: { configuracaoFamiliar: '', redeDeApoio: '', condicoesDoTerritorio: '', fatoresDeProtecaoERisco: '' },
  campos: [
    texto('configuracaoFamiliar', 'Configuração familiar', 'Descreva a Configuração familiar.'),
    texto('redeDeApoio', 'Rede de apoio', 'Descreva a Rede de apoio.'),
    texto(
      'condicoesDoTerritorio',
      'Condições do território e ambiente de vida',
      'Descreva as Condições do território e ambiente de vida.',
    ),
    texto('fatoresDeProtecaoERisco', 'Fatores de proteção e de risco no território'),
  ],
}

const marcouOutra = (dados: AvaliacaoDaEsf) => dados.necessidadesDeApoio.includes('OUTRA')

const AVALIACAO: RegrasDaEtapa<AvaliacaoDaEsf> = {
  vazia: { visaoDaEsf: '', necessidadesDeApoio: [], outraNecessidade: '', objetivos: '', impactos: '', sintese: '' },
  campos: [
    texto('visaoDaEsf', 'Análise da equipe sobre o caso', 'Descreva a Análise da equipe sobre o caso.'),
    {
      campo: 'necessidadesDeApoio',
      rotulo: 'Principais necessidades de apoio da equipe',
      faltando: 'Marque pelo menos uma das Principais necessidades de apoio da equipe.',
      tipo: 'escolhas',
      valores: NECESSIDADES_DE_APOIO,
    },
    {
      campo: 'outraNecessidade',
      rotulo: 'Outra necessidade de apoio',
      faltando: 'Especifique a outra necessidade de apoio.',
      exigidoSe: marcouOutra,
      tipo: 'texto',
      limite: LIMITES_DA_SOLICITACAO.outraNecessidade,
    },
    texto('objetivos', 'Objetivos esperados com o apoio matricial', 'Descreva os Objetivos esperados com o apoio matricial.'),
    texto('impactos', 'Impactos do caso na equipe e no processo de trabalho'),
    texto(
      'sintese',
      'Síntese da situação e foco da discussão',
      'Descreva a Síntese da situação e foco da discussão com a equipe matriciadora.',
    ),
  ],
  normalizar: (dados) => (marcouOutra(dados) ? dados : { ...dados, outraNecessidade: '' }),
}

const PARTICIPACAO: RegrasDaEtapa<ParticipacaoEEnvio> = {
  vazia: { participacaoDaPessoa: null, participacaoDaFamilia: null, observacoes: '', confirmacao: false },
  campos: [
    {
      campo: 'participacaoDaPessoa',
      rotulo: 'Participação da pessoa (usuário[a])',
      faltando: 'Responda sobre a Participação da pessoa (usuário[a]).',
      tipo: 'escolha',
      valores: PARTICIPACOES,
    },
    {
      campo: 'participacaoDaFamilia',
      rotulo: 'Participação da família ou responsável',
      faltando: 'Responda sobre a Participação da família ou responsável.',
      tipo: 'escolha',
      valores: PARTICIPACOES,
    },
    texto('observacoes', 'Observações adicionais'),
    {
      campo: 'confirmacao',
      rotulo: 'Confirmação',
      faltando: 'Confirme que as informações são verdadeiras e autorize o compartilhamento.',
      tipo: 'confirmacao',
    },
  ],
}

const REGRAS: { [E in EtapaDaSolicitacao]: RegrasDaEtapa<Solicitacao[E]> } = {
  contextualizacao: CONTEXTUALIZACAO,
  historia: HISTORIA,
  familiaETerritorio: FAMILIA_E_TERRITORIO,
  avaliacao: AVALIACAO,
  participacao: PARTICIPACAO,
}

/** Ordem das etapas 2 a 6 no assistente. */
export const ETAPAS_DE_2_A_6: readonly EtapaDaSolicitacao[] = [
  'contextualizacao',
  'historia',
  'familiaETerritorio',
  'avaliacao',
  'participacao',
]

export function etapaVazia<E extends EtapaDaSolicitacao>(etapa: E): Solicitacao[E] {
  return structuredClone(REGRAS[etapa].vazia) as Solicitacao[E]
}

/**
 * A Solicitação com todas as etapas, vazias quando ainda não existem no registro (Caso gravado
 * antes das etapas 2 a 6, ou criado por outra área só com a identificação).
 */
export function completarSolicitacao(solicitacao: Pick<Solicitacao, 'identificacao'> & Partial<Solicitacao>): Solicitacao {
  const completa = { ...solicitacao } as Solicitacao
  for (const etapa of ETAPAS_DE_2_A_6) {
    Object.assign(completa, { [etapa]: { ...etapaVazia(etapa), ...solicitacao[etapa] } })
  }
  return completa
}

/** Junta o que a tela mandou ao que já estava gravado e aplica a normalização da etapa. */
export function mesclarEtapa<E extends EtapaDaSolicitacao>(
  etapa: E,
  atual: Solicitacao[E] | undefined,
  dados: Partial<Solicitacao[E]>,
): Solicitacao[E] {
  const regras = REGRAS[etapa] as unknown as RegrasDaEtapa<Solicitacao[E]>
  const mesclada = { ...regras.vazia, ...atual, ...dados }
  return regras.normalizar ? regras.normalizar(mesclada) : mesclada
}

const vazio = (valor: unknown) =>
  valor === null || valor === undefined || valor === false || (typeof valor === 'string' && !valor.trim()) ||
  (Array.isArray(valor) && valor.length === 0)

/** Obrigatórios da etapa que faltam, campo → mensagem, na ordem da tela. Vazio = etapa concluída. */
export function pendenciasDaEtapa<E extends EtapaDaSolicitacao>(etapa: E, dados: Solicitacao[E]): Record<string, string> {
  const pendencias: Record<string, string> = {}
  for (const campo of REGRAS[etapa].campos as Campo<Solicitacao[E]>[]) {
    const exigido = campo.faltando && (campo.exigidoSe ? campo.exigidoSe(dados) : true)
    if (exigido && vazio(dados[campo.campo])) pendencias[campo.campo] = campo.faltando!
  }
  return pendencias
}

const milhar = (n: number) => n.toLocaleString('pt-BR')

/**
 * Valores que nem o rascunho aceita (US 48): texto acima do limite, data inexistente ou futura,
 * opção fora da lista. Campo vazio é permitido.
 */
export function errosDaEtapa<E extends EtapaDaSolicitacao>(
  ctx: Contexto,
  etapa: E,
  dados: Solicitacao[E],
): Record<string, string> {
  const erros: Record<string, string> = {}
  for (const campo of REGRAS[etapa].campos as Campo<Solicitacao[E]>[]) {
    const valor: unknown = dados[campo.campo]
    if (vazio(valor)) continue
    const erro = erroDoCampo(ctx, campo, valor)
    if (erro) erros[campo.campo] = erro
  }
  return erros
}

function erroDoCampo<T>(ctx: Contexto, campo: Campo<T>, valor: unknown): string | null {
  switch (campo.tipo) {
    case 'texto':
      if (typeof valor !== 'string') return `Preencha ${campo.rotulo} com texto.`
      return valor.length > campo.limite ? `${campo.rotulo} pode ter até ${milhar(campo.limite)} caracteres.` : null
    case 'data':
      if (typeof valor !== 'string' || !ehDataValida(valor)) return `Informe uma data válida em ${campo.rotulo}.`
      return valor > hoje(ctx) ? `${campo.rotulo} não pode ser depois de hoje.` : null
    case 'escolha':
      return campo.valores.includes(valor as string) ? null : `Escolha Sim, Não ou Parcialmente em ${campo.rotulo}.`
    case 'escolhas':
      return Array.isArray(valor) && valor.every((v) => campo.valores.includes(v))
        ? null
        : `Escolha entre as opções de ${campo.rotulo}.`
    case 'confirmacao':
      return typeof valor === 'boolean' ? null : `Marque ou desmarque a ${campo.rotulo}.`
  }
}

export interface SituacaoDaEtapa {
  numero: number
  titulo: string
  /** Sem obrigatórios faltando: o stepper mostra o ✓ (US 40). */
  concluida: boolean
  /** Obrigatórios que faltam, campo → mensagem (o resumo e o Envio listam). */
  pendencias: Record<string, string>
}

/** Pendências de cada etapa, na ordem do assistente. */
export function pendenciasDasEtapas(solicitacao: Solicitacao): Record<string, string>[] {
  return [
    pendenciasDaIdentificacao(solicitacao.identificacao),
    ...ETAPAS_DE_2_A_6.map((etapa) => pendenciasDaEtapa(etapa, solicitacao[etapa])),
  ]
}

export function situacaoDasEtapas(solicitacao: Solicitacao): SituacaoDaEtapa[] {
  const pendencias = pendenciasDasEtapas(solicitacao)
  return ETAPAS_DA_SOLICITACAO.map((titulo, posicao) => ({
    numero: posicao + 1,
    titulo,
    concluida: Object.keys(pendencias[posicao]).length === 0,
    pendencias: pendencias[posicao],
  }))
}
