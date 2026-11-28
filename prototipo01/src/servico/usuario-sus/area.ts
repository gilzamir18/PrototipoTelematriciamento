import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { usuariosSus, type UsuarioSus } from './repositorio'
import { validarDadosDoUsuarioSus } from './validacao'

/** Dados que a UBS informa ao cadastrar ou alterar um Usuário do SUS. */
export interface DadosDoUsuarioSus {
  nome: string
  /** `AAAA-MM-DD`. */
  dataDeNascimento: string
  municipio: string
  /** Opcional; só no formato mascarado (`703.XXX.XXX-XX` ou `898 XXXX XXXX XXXX`). */
  cpfCns?: string | null
}

/** O Usuário do SUS como a UBS o vê no cadastro. */
export interface FichaDoUsuarioSus {
  id: string
  identificador: string
  nome: string
  dataDeNascimento: string
  municipio: string
  cpfCns: string | null
}

const ficha = ({ id, identificador, nome, dataDeNascimento, municipio, cpfCns }: UsuarioSus): FichaDoUsuarioSus => ({
  id,
  identificador,
  nome,
  dataDeNascimento,
  municipio,
  cpfCns,
})

function proximoIdentificador(ctx: Contexto): string {
  const maior = Math.max(0, ...usuariosSus.listar(ctx).map((u) => Number(u.identificador.slice(3))))
  return `US-${String(maior + 1).padStart(6, '0')}`
}

/** Código da área: mesmo nome e data de nascimento de alguém já cadastrado (US 36). */
export const CODIGOS_DO_USUARIO_SUS = {
  POSSIVEL_DUPLICIDADE: 'POSSIVEL_DUPLICIDADE',
} as const

/** Para comparar nomes: sem acento, sem maiúsculas e com um espaço entre as palavras. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
}

/** Termo `US-000123`, `us-123` ou `000123` → 123; outro termo → `null`. */
function numeroDoIdentificador(termo: string): number | null {
  const encontrado = /^(?:us-?)?(\d+)$/i.exec(termo)
  return encontrado ? Number(encontrado[1]) : null
}

/** Termo `DD/MM/AAAA` → `AAAA-MM-DD`; outro termo → `null`. */
function dataDoTermo(termo: string): string | null {
  const encontrado = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(termo)
  return encontrado ? `${encontrado[3]}-${encontrado[2]}-${encontrado[1]}` : null
}

function possiveisDuplicados(ctx: Contexto, nome: string, dataDeNascimento: string, ignorarId?: string) {
  return usuariosSus
    .listar(ctx)
    .filter(
      (u) => u.id !== ignorarId && u.dataDeNascimento === dataDeNascimento && normalizar(u.nome) === normalizar(nome),
    )
}

function avisoDeDuplicidade<T>(duplicados: UsuarioSus[]): Resultado<T> {
  const quem = duplicados.map((u) => `${u.nome} (${u.identificador}), de ${u.municipio}`).join('; ')
  return falha(
    CODIGOS_DO_USUARIO_SUS.POSSIVEL_DUPLICIDADE,
    `Já existe Usuário do SUS com o mesmo nome e data de nascimento: ${quem}. Confira se é a mesma pessoa antes de continuar.`,
  )
}

/** Quantos resultados a busca devolve, no máximo. */
const MAXIMO_DA_BUSCA = 20

function criar(ctx: Contexto) {
  return {
    /**
     * US 33: busca por parte do nome (sem acento), data de nascimento (`DD/MM/AAAA`) ou identificador
     * local. O cadastro é único e compartilhado entre as UBS.
     */
    buscar(sessao: Sessao, termo: string): Resultado<FichaDoUsuarioSus[]> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const limpo = termo.trim()
      if (limpo.length < 2) return sucesso([])
      const numero = numeroDoIdentificador(limpo)
      const data = dataDoTermo(limpo)
      const nome = normalizar(limpo)
      const encontrados = usuariosSus.listar(ctx).filter((u) => {
        if (numero !== null) return Number(u.identificador.slice(3)) === numero
        if (data !== null) return u.dataDeNascimento === data
        return normalizar(u.nome).includes(nome)
      })
      return sucesso(
        encontrados
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.identificador.localeCompare(b.identificador))
          .slice(0, MAXIMO_DA_BUSCA)
          .map(ficha),
      )
    },

    /**
     * US 34–36: cadastro ali mesmo, na Solicitação, com identificador local gerado. Mesmo nome e data
     * de nascimento de alguém já cadastrado geram o aviso `POSSIVEL_DUPLICIDADE`; a UBS decide se
     * continua com `confirmarDuplicidade`.
     */
    cadastrar(
      sessao: Sessao,
      dados: DadosDoUsuarioSus,
      { confirmarDuplicidade = false }: { confirmarDuplicidade?: boolean } = {},
    ): Resultado<FichaDoUsuarioSus> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const validacao = validarDadosDoUsuarioSus(ctx, dados)
      if (!validacao.ok) return falha(CODIGOS.CAMPOS_INVALIDOS, 'Confira os campos destacados.', validacao.campos)
      const duplicados = possiveisDuplicados(ctx, validacao.dados.nome, validacao.dados.dataDeNascimento)
      if (duplicados.length > 0 && !confirmarDuplicidade) return avisoDeDuplicidade(duplicados)
      const instante = agora(ctx)
      const usuario: UsuarioSus = {
        id: ctx.gerarId(),
        identificador: proximoIdentificador(ctx),
        ...validacao.dados,
        criadoEm: instante,
        criadoPor: conta.id,
        alteradoEm: instante,
        alteradoPor: conta.id,
      }
      usuariosSus.gravar(ctx, usuario)
      return sucesso(ficha(usuario))
    },

    /** US 37: alteração dos dados, com as mesmas regras do cadastro; o identificador local não muda. */
    alterar(
      sessao: Sessao,
      id: string,
      dados: DadosDoUsuarioSus,
      { confirmarDuplicidade = false }: { confirmarDuplicidade?: boolean } = {},
    ): Resultado<FichaDoUsuarioSus> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const existente = usuariosSus.obter(ctx, id)
      if (!existente) return falha(CODIGOS.NAO_ENCONTRADO, 'Usuário do SUS não encontrado.')
      const validacao = validarDadosDoUsuarioSus(ctx, dados)
      if (!validacao.ok) return falha(CODIGOS.CAMPOS_INVALIDOS, 'Confira os campos destacados.', validacao.campos)
      const duplicados = possiveisDuplicados(ctx, validacao.dados.nome, validacao.dados.dataDeNascimento, id)
      if (duplicados.length > 0 && !confirmarDuplicidade) return avisoDeDuplicidade(duplicados)
      const alterado: UsuarioSus = {
        ...existente,
        ...validacao.dados,
        alteradoEm: agora(ctx),
        alteradoPor: autorizacao.dados.id,
      }
      usuariosSus.gravar(ctx, alterado)
      return sucesso(ficha(alterado))
    },
  }
}

export const area = definirArea('usuarioSus', criar)

declare module '../nucleo/areas' {
  interface Areas {
    usuarioSus: ReturnType<typeof criar>
  }
}
