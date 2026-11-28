import { diasAtras } from '../nucleo/contexto'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { anexos, type CategoriaDoAnexo } from './repositorio'
import { validarArquivo, type ArquivoEscolhido } from './validacao'

const KB = 1024

const MARIA = { casoId: 'caso-rascunho-maria', enviadoPor: 'conta-juliana-souza', dias: 2 }

/**
 * Anexos de demonstração (US 57, 58). Só metadados; cada arquivo passa pela mesma validação da operação.
 * - Rascunho de Maria Santos: genograma e ecomapa na etapa 4 e um relatório na etapa 6.
 * - Caso de Raimunda Costa, enviado à Equipe do CAPS Geral Norte: um relatório anexado antes do Envio,
 *   para a Equipe ver os Anexos do Caso.
 * Os outros rascunhos ficam sem Anexos, para mostrar "Nenhum arquivo inserido.".
 */
const ANEXOS: {
  id: string
  casoId: string
  enviadoPor: string
  /** Quantos dias atrás; antes do Envio, se o Caso foi enviado. */
  dias: number
  categoria: CategoriaDoAnexo
  arquivo: ArquivoEscolhido
}[] = [
  {
    ...MARIA,
    id: 'anexo-maria-genograma',
    categoria: 'GENOGRAMA',
    arquivo: { nome: 'genograma-familia-santos.png', tipo: 'image/png', tamanho: 412 * KB },
  },
  {
    ...MARIA,
    id: 'anexo-maria-ecomapa',
    categoria: 'ECOMAPA',
    arquivo: { nome: 'ecomapa-maria-santos.jpg', tipo: 'image/jpeg', tamanho: 286 * KB },
  },
  {
    ...MARIA,
    id: 'anexo-maria-relatorio',
    categoria: 'OUTRO',
    arquivo: { nome: 'relatorio-acompanhamento-esf.pdf', tipo: 'application/pdf', tamanho: 1_843 * KB },
  },
  {
    id: 'anexo-raimunda-relatorio',
    casoId: 'caso-enviado-raimunda',
    enviadoPor: 'conta-juliana-souza',
    dias: 3,
    categoria: 'OUTRO',
    arquivo: { nome: 'relatorio-psicologico.pdf', tipo: 'application/pdf', tamanho: 734 * KB },
  },
]

export const dadosDemo = definirDadosDemo({
  ordem: 55,
  versao: 1,
  carregar(ctx) {
    for (const { id, casoId, enviadoPor, dias, categoria, arquivo } of ANEXOS) {
      const formato = validarArquivo(arquivo)
      if (!formato.ok) throw new Error(`Anexo de demonstração inválido: ${formato.erro.mensagem}`)
      anexos.gravar(ctx, {
        id,
        casoId,
        categoria,
        nome: arquivo.nome,
        tipo: formato.dados,
        tamanho: arquivo.tamanho,
        enviadoPor,
        enviadoEm: diasAtras(ctx, dias),
      })
    }
  },
})
