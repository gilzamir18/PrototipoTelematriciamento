import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { aplicar } from '../caso/aplicar'
import { casos } from '../caso/repositorio'
import { casoVisivel } from '../caso/visibilidade'
import { contas } from '../contas/repositorio'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { anexos, type Anexo, type CategoriaDoAnexo } from './repositorio'
import { validarArquivo, type ArquivoEscolhido } from './validacao'

export type { CategoriaDoAnexo, FormatoDoAnexo } from './repositorio'
export type { ArquivoEscolhido } from './validacao'
export { CODIGOS_DE_ANEXO, FORMATOS_ACEITOS, TAMANHO_MAXIMO_DO_ANEXO } from './validacao'

/** Uma linha de "Arquivos anexados" (US 57), com o nome de quem enviou. */
export interface AnexoListado extends Omit<Anexo, 'enviadoPor'> {
  enviadoPor: string
}

/** O que "abrir" um Anexo devolve no protótipo (US 58). */
export interface AnexoAberto {
  anexo: AnexoListado
  visualizacaoDisponivel: false
  aviso: string
}

const AVISO_DE_VISUALIZACAO =
  'A visualização de arquivos não está disponível no protótipo. Ele guarda só os dados do Anexo (nome, tipo, tamanho, quem enviou e quando), não o conteúdo do arquivo.'

const CATEGORIAS: readonly string[] = ['GENOGRAMA', 'ECOMAPA', 'OUTRO'] satisfies CategoriaDoAnexo[]

const nomeDaConta = (ctx: Contexto, id: string) => contas.obter(ctx, id)?.nome ?? 'Conta removida'

function listado(ctx: Contexto, anexo: Anexo): AnexoListado {
  return { ...anexo, enviadoPor: nomeDaConta(ctx, anexo.enviadoPor) }
}

function criar(ctx: Contexto) {
  return {
    /** US 55: anexa um arquivo à Solicitação de um Caso da UBS da Conta, enquanto é rascunho. */
    anexarNaSolicitacao(
      sessao: Sessao,
      entrada: { casoId: string; categoria: CategoriaDoAnexo; arquivo: ArquivoEscolhido },
    ): Resultado<AnexoListado> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      if (!CATEGORIAS.includes(entrada.categoria)) {
        return falha(CODIGOS.CAMPOS_INVALIDOS, 'Escolha onde o arquivo entra: genograma, ecomapa ou outros documentos.', {
          categoria: 'Categoria do Anexo inválida.',
        })
      }
      const visivel = casoVisivel(ctx, conta, entrada.casoId)
      if (!visivel.ok) return visivel
      const caso = visivel.dados
      const editado = aplicar(ctx, caso, 'EDITAR_SOLICITACAO', conta.id)
      if (!editado.ok) return editado
      const formato = validarArquivo(entrada.arquivo)
      if (!formato.ok) return formato
      const anexo: Anexo = {
        id: ctx.gerarId(),
        casoId: caso.id,
        categoria: entrada.categoria,
        nome: entrada.arquivo.nome,
        tipo: formato.dados,
        tamanho: entrada.arquivo.tamanho,
        enviadoPor: conta.id,
        enviadoEm: agora(ctx),
      }
      anexos.gravar(ctx, anexo)
      casos.gravar(ctx, editado.dados)
      return sucesso(listado(ctx, anexo))
    },

    /** US 57: "Arquivos anexados" da Solicitação de um Caso, do mais antigo ao mais recente. */
    anexosDoCaso(sessao: Sessao, casoId: string): Resultado<AnexoListado[]> {
      const autorizacao = autorizar(ctx, sessao)
      if (!autorizacao.ok) return autorizacao
      const visivel = casoVisivel(ctx, autorizacao.dados, casoId)
      if (!visivel.ok) return visivel
      return sucesso(
        anexos
          .listar(ctx)
          .filter((anexo) => anexo.casoId === casoId)
          .sort((a, b) => a.enviadoEm.localeCompare(b.enviadoEm))
          .map((anexo) => listado(ctx, anexo)),
      )
    },

    /**
     * US 58: abrir um Anexo. O protótipo não guarda o conteúdo, então devolve os metadados e o aviso
     * de que a visualização não está disponível, para qualquer Conta que veja o Caso.
     */
    abrirAnexo(sessao: Sessao, anexoId: string): Resultado<AnexoAberto> {
      const autorizacao = autorizar(ctx, sessao)
      if (!autorizacao.ok) return autorizacao
      const anexo = anexos.obter(ctx, anexoId)
      if (!anexo) return falha(CODIGOS.NAO_ENCONTRADO, 'Anexo não encontrado.')
      const visivel = casoVisivel(ctx, autorizacao.dados, anexo.casoId)
      if (!visivel.ok) return visivel
      return sucesso({ anexo: listado(ctx, anexo), visualizacaoDisponivel: false, aviso: AVISO_DE_VISUALIZACAO })
    },
  }
}

export const area = definirArea('anexo', criar)

declare module '../nucleo/areas' {
  interface Areas {
    anexo: ReturnType<typeof criar>
  }
}
