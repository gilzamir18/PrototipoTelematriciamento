/**
 * Validação dos Anexos da Solicitação (spec #1, "Anexos"; RNF07): PDF, PNG ou JPG de até 10 MB,
 * conferindo a extensão, o tipo e o tamanho. Usada pela operação e pelos dados de demonstração.
 */
import { falha, sucesso, type Resultado } from '../resultado'
import type { FormatoDoAnexo } from './repositorio'

/** O que a tela sabe do arquivo escolhido (`File`): só os metadados. */
export interface ArquivoEscolhido {
  nome: string
  /** Tipo MIME informado pelo navegador (`File.type`). */
  tipo: string
  /** Em bytes. */
  tamanho: number
}

/** Extensões e tipos MIME de cada formato aceito na Solicitação (spec #1, "Anexos"). */
export const FORMATOS_ACEITOS: Record<FormatoDoAnexo, { extensoes: string[]; tipos: string[] }> = {
  PDF: { extensoes: ['pdf'], tipos: ['application/pdf'] },
  PNG: { extensoes: ['png'], tipos: ['image/png'] },
  JPG: { extensoes: ['jpg', 'jpeg'], tipos: ['image/jpeg'] },
}

const extensaoDe = (nome: string) => (nome.includes('.') ? nome.split('.').pop()!.toLowerCase() : '')

/** Limite de cada arquivo na Solicitação: 10 MB. */
export const TAMANHO_MAXIMO_DO_ANEXO = 10 * 1024 * 1024

export const CODIGOS_DE_ANEXO = {
  /** Extensão fora de PDF, PNG e JPG, ou tipo do arquivo diferente do que a extensão diz. */
  FORMATO_NAO_ACEITO: 'FORMATO_NAO_ACEITO',
  /** Acima de `TAMANHO_MAXIMO_DO_ANEXO`. */
  TAMANHO_EXCEDIDO: 'TAMANHO_EXCEDIDO',
  ARQUIVO_VAZIO: 'ARQUIVO_VAZIO',
} as const

const emMegabytes = (bytes: number) =>
  `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`

/**
 * Valida o arquivo pela extensão, pelo tipo e pelo tamanho (spec #1, "Anexos"; RNF07) e devolve o
 * formato. A mensagem diz o nome do arquivo e o que fazer.
 */
export function validarArquivo({ nome, tipo, tamanho }: ArquivoEscolhido): Resultado<FormatoDoAnexo> {
  const extensao = extensaoDe(nome)
  const formato = (Object.keys(FORMATOS_ACEITOS) as FormatoDoAnexo[]).find((f) => FORMATOS_ACEITOS[f].extensoes.includes(extensao))
  if (!formato) {
    return falha(
      CODIGOS_DE_ANEXO.FORMATO_NAO_ACEITO,
      `O arquivo "${nome}" não está num formato aceito. Anexe um arquivo PDF, PNG ou JPG.`,
    )
  }
  if (!FORMATOS_ACEITOS[formato].tipos.includes(tipo.toLowerCase())) {
    return falha(
      CODIGOS_DE_ANEXO.FORMATO_NAO_ACEITO,
      `O tipo do arquivo "${nome}" não corresponde à extensão .${extensao}. Anexe um arquivo PDF, PNG ou JPG válido.`,
    )
  }
  if (!(tamanho > 0)) {
    return falha(CODIGOS_DE_ANEXO.ARQUIVO_VAZIO, `O arquivo "${nome}" está vazio. Escolha outro arquivo.`)
  }
  if (tamanho > TAMANHO_MAXIMO_DO_ANEXO) {
    return falha(
      CODIGOS_DE_ANEXO.TAMANHO_EXCEDIDO,
      `O arquivo "${nome}" tem ${emMegabytes(tamanho)} e passa do limite de ${emMegabytes(TAMANHO_MAXIMO_DO_ANEXO)}. Reduza o arquivo ou anexe outro.`,
    )
  }
  return sucesso(formato)
}

