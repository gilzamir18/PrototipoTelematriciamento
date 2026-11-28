import { colecao } from '../nucleo/colecao'

export type SimOuNao = 'SIM' | 'NAO'

/** "Discussão assistencial" (pág. 24): os dois campos são obrigatórios para encerrar o Caso. */
export interface DiscussaoAssistencial {
  /** Síntese da situação discutida no encontro (até 1.000 caracteres). */
  sintese: string
  /** Principais consensos e definições da Equipe (até 500 caracteres). */
  consensos: string
}

/** "Tipo de ação" do apoio técnico-pedagógico (pág. 25). */
export type TipoDeAcaoFormativa =
  | 'ORIENTACAO_TECNICA'
  | 'DISCUSSAO_DE_CASO_FORMATIVA'
  | 'MINIOFICINA_OU_RODA_DE_CONVERSA'
  | 'ESTUDO_DE_PROTOCOLO'
  | 'OUTRO'

/** Material ou recurso sugerido: só os metadados do arquivo, ou um link. */
export type MaterialSugerido =
  | { tipo: 'ARQUIVO'; nome: string; formato: string; tamanho: number }
  | { tipo: 'LINK'; url: string }

/** "Apoio técnico-pedagógico / Educação Permanente" (pág. 25): seção não obrigatória. */
export interface ApoioTecnicoPedagogico {
  /** Ações discutidas / pactuadas (até 1.000 caracteres). */
  acoes: string
  tiposDeAcao: TipoDeAcaoFormativa[]
  /** Texto de "Outro"; fica vazio quando "Outro" não está marcado. */
  outroTipo: string
  materiais: MaterialSugerido[]
}

/** Quem cuida do Encaminhamento: APS (a UBS), CAPS ou Compartilhada (APS + CAPS). */
export type ResponsavelPeloEncaminhamento = 'APS' | 'CAPS' | 'COMPARTILHADA'

/** Ação pactuada na Reunião para o Caso, com responsável e prazo (GLOSSARY). */
export interface Encaminhamento {
  responsavel: ResponsavelPeloEncaminhamento | null
  /** Encaminhamento / ação pactuada (até 500 caracteres). */
  acao: string
  /** `AAAA-MM-DD`, não anterior à data da Reunião. */
  prazo: string | null
}

/** "Quem participou da validação?" dos Encaminhamentos com o Usuário do SUS (pág. 26). */
export interface ValidacaoDosEncaminhamentos {
  usuario: boolean
  /** Familiar ou responsável. */
  familia: boolean
  /** "Outro": `null` quando não marcado; senão, o texto livre. */
  outro: string | null
}

/** "Encaminhamentos (compartilhados)" (pág. 26). */
export interface EncaminhamentosDoEncontro {
  itens: Encaminhamento[]
  /** "O encaminhamento foi compartilhado/validado com o usuário?" */
  compartilhadoComUsuario: SimOuNao | null
  /** Só vale quando `compartilhadoComUsuario` é SIM. */
  validacao: ValidacaoDosEncaminhamentos
}

/** "Forma de participação" do Usuário do SUS (pág. 27). */
export type FormaDeParticipacao = 'SINCRONA' | 'PARCIAL' | 'NAO_SE_APLICA'

/** "Participação do usuário" (pág. 27): tudo obrigatório, menos as observações. */
export interface ParticipacaoDoUsuario {
  participou: SimOuNao | null
  formas: FormaDeParticipacao[]
  /** Principais contribuições do usuário (até 1.000 caracteres). */
  contribuicoes: string
  /** "Houve pactuação de condutas com o usuário?" */
  pactuacao: SimOuNao | null
  /** Até 500 caracteres. */
  observacoes: string
}

/** "Próximos passos": seção não obrigatória. */
export interface ProximosPassos {
  texto: string
}

export type NovoMatriciamento = 'SIM' | 'NAO' | 'A_DEFINIR'

/** "Encerramento do encontro" (pág. 28): as duas respostas são obrigatórias. */
export interface EncerramentoDoEncontro {
  construirPts: SimOuNao | null
  novoMatriciamento: NovoMatriciamento | null
}

/** As seis seções do Registro, na ordem da tela. */
export interface SecoesDoRegistro {
  discussao: DiscussaoAssistencial
  apoio: ApoioTecnicoPedagogico
  encaminhamentos: EncaminhamentosDoEncontro
  participacao: ParticipacaoDoUsuario
  proximosPassos: ProximosPassos
  encerramento: EncerramentoDoEncontro
}

export type SecaoDoRegistro = keyof SecoesDoRegistro

/**
 * Registro do encontro de um Caso (GLOSSARY; ADR 0007): uma única versão por Caso, salva como
 * rascunho por qualquer participante com Conta enquanto o Caso está em discussão na Reunião. O `id`
 * é o do Caso, porque cada Caso é discutido em no máximo uma Reunião (RN12, ADR 0008).
 */
export interface RegistroDoEncontro extends SecoesDoRegistro {
  id: string
  casoId: string
  reuniaoId: string
  criadoEm: string
  criadoPor: string
  alteradoEm: string
  alteradoPor: string
}

export const registros = colecao<RegistroDoEncontro>('registros-do-encontro')
