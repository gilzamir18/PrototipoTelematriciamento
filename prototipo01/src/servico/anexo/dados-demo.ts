import { diasAtras } from '../nucleo/contexto'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { anexos, type CategoriaDoAnexo } from './repositorio'
import { validarArquivo, type ArquivoEscolhido } from './validacao'

const KB = 1024

/**
 * Anexos do rascunho de Maria Santos (`caso-rascunho-maria`, da Juliana Souza): genograma e ecomapa
 * na etapa 4 e um relatório na etapa 6, para mostrar "Arquivos anexados" (US 57) e o aviso ao abrir
 * (US 58). Os outros rascunhos ficam sem Anexos, para mostrar "Nenhum arquivo inserido.".
 * Só metadados; cada arquivo passa pela mesma validação da operação.
 */
const ANEXOS: { id: string; categoria: CategoriaDoAnexo; arquivo: ArquivoEscolhido }[] = [
  {
    id: 'anexo-maria-genograma',
    categoria: 'GENOGRAMA',
    arquivo: { nome: 'genograma-familia-santos.png', tipo: 'image/png', tamanho: 412 * KB },
  },
  {
    id: 'anexo-maria-ecomapa',
    categoria: 'ECOMAPA',
    arquivo: { nome: 'ecomapa-maria-santos.jpg', tipo: 'image/jpeg', tamanho: 286 * KB },
  },
  {
    id: 'anexo-maria-relatorio',
    categoria: 'OUTRO',
    arquivo: { nome: 'relatorio-acompanhamento-esf.pdf', tipo: 'application/pdf', tamanho: 1_843 * KB },
  },
]

export const dadosDemo = definirDadosDemo({
  ordem: 55,
  versao: 1,
  carregar(ctx) {
    for (const { id, categoria, arquivo } of ANEXOS) {
      const formato = validarArquivo(arquivo)
      if (!formato.ok) throw new Error(`Anexo de demonstração inválido: ${formato.erro.mensagem}`)
      anexos.gravar(ctx, {
        id,
        casoId: 'caso-rascunho-maria',
        categoria,
        nome: arquivo.nome,
        tipo: formato.dados,
        tamanho: arquivo.tamanho,
        enviadoPor: 'conta-juliana-souza',
        enviadoEm: diasAtras(ctx, 2),
      })
    }
  },
})
