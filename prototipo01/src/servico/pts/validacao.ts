/**
 * Regras dos cinco campos do Projeto Terapêutico Singular (spec #1, "PTS"; pág. 30; US 131, 132):
 * - Rascunho aceita campos vazios, mas recusa valores acima do limite (`CAMPOS_INVALIDOS`).
 * - Salvar como definitivo exige todos os 5 campos preenchidos e dentro do limite (`CAMPOS_INVALIDOS`).
 */
import type { CampoDoPts, CamposDoPts, SituacaoDoPts } from './repositorio'

export const CODIGOS_DO_PTS = {
  /** Criar ou editar o PTS fora de `EM_ACOMPANHAMENTO` (antes do acompanhamento ou depois de concluído). */
  PTS_SO_PARA_LEITURA: 'PTS_SO_PARA_LEITURA',
} as const

/** Limites de caracteres definidos na spec #1 e na pág. 30. */
export const LIMITES_DO_PTS: Record<CampoDoPts, number> = {
  diagnostico: 1000,
  objetivosDoCuidado: 500,
  metasEAcoes: 1000,
  responsabilidades: 500,
  avaliacaoERevisao: 500,
}

export const ROTULO_DA_SITUACAO_DO_PTS: Record<SituacaoDoPts, string> = {
  RASCUNHO: 'Rascunho',
  DEFINITIVO: 'Definitivo',
}

export interface DefinicaoDoCampoDoPts {
  campo: CampoDoPts
  /** Título curto exibido na navegação lateral da pág. 30. */
  tituloCurto: string
  /** Rótulo completo do campo no formulário da pág. 30. */
  rotulo: string
  limite: number
  mensagemFaltando: string
}

export const CAMPOS_DO_PTS: readonly DefinicaoDoCampoDoPts[] = [
  {
    campo: 'diagnostico',
    tituloCurto: 'Diagnóstico compartilhado',
    rotulo: '1. Diagnóstico (situação de saúde e necessidades)',
    limite: LIMITES_DO_PTS.diagnostico,
    mensagemFaltando: 'Preencha o diagnóstico (situação de saúde e necessidades).',
  },
  {
    campo: 'objetivosDoCuidado',
    tituloCurto: 'Objetivos do cuidado',
    rotulo: '2. Objetivos do cuidado',
    limite: LIMITES_DO_PTS.objetivosDoCuidado,
    mensagemFaltando: 'Defina os objetivos do cuidado.',
  },
  {
    campo: 'metasEAcoes',
    tituloCurto: 'Metas e ações',
    rotulo: '3. Metas e ações (o que será feito, por quem e quando)',
    limite: LIMITES_DO_PTS.metasEAcoes,
    mensagemFaltando: 'Descreva as metas e ações (o que será feito, por quem e quando).',
  },
  {
    campo: 'responsabilidades',
    tituloCurto: 'Responsabilidades',
    rotulo: '4. Responsabilidades',
    limite: LIMITES_DO_PTS.responsabilidades,
    mensagemFaltando: 'Defina as responsabilidades.',
  },
  {
    campo: 'avaliacaoERevisao',
    tituloCurto: 'Avaliação e revisão',
    rotulo: '5. Avaliação e revisão',
    limite: LIMITES_DO_PTS.avaliacaoERevisao,
    mensagemFaltando: 'Estabeleça os critérios de avaliação e a previsão de revisão do PTS.',
  },
]

export function ptsVazio(): CamposDoPts {
  return {
    diagnostico: '',
    objetivosDoCuidado: '',
    metasEAcoes: '',
    responsabilidades: '',
    avaliacaoERevisao: '',
  }
}

const milhar = (numero: number) => numero.toLocaleString('pt-BR')
const vazio = (texto: string) => !texto.trim()

/** Erros que nem o rascunho aceita: textos acima do limite de caracteres. */
export function errosDoRascunhoDoPts(campos: CamposDoPts): Record<string, string> {
  const erros: Record<string, string> = {}
  for (const definicao of CAMPOS_DO_PTS) {
    const valor = campos[definicao.campo]
    if (valor.length > definicao.limite) {
      erros[definicao.campo] = `${definicao.tituloCurto} pode ter até ${milhar(definicao.limite)} caracteres.`
    }
  }
  return erros
}

/** Erros para salvar o PTS como definitivo: todos os 5 campos obrigatórios e dentro do limite. */
export function errosDoPtsDefinitivo(campos: CamposDoPts): Record<string, string> {
  const erros: Record<string, string> = {}
  for (const definicao of CAMPOS_DO_PTS) {
    const valor = campos[definicao.campo]
    if (vazio(valor)) {
      erros[definicao.campo] = definicao.mensagemFaltando
    } else if (valor.length > definicao.limite) {
      erros[definicao.campo] = `${definicao.tituloCurto} pode ter até ${milhar(definicao.limite)} caracteres.`
    }
  }
  return erros
}

export interface SituacaoDoCampoDoPts {
  campo: CampoDoPts
  tituloCurto: string
  preenchido: boolean
}

export function situacaoDosCamposDoPts(campos: CamposDoPts): SituacaoDoCampoDoPts[] {
  return CAMPOS_DO_PTS.map(({ campo, tituloCurto, limite }) => ({
    campo,
    tituloCurto,
    preenchido: !vazio(campos[campo]) && campos[campo].length <= limite,
  }))
}
