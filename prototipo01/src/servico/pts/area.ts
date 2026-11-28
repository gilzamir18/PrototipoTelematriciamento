/**
 * Projeto Terapêutico Singular — PTS (spec #1, "PTS"; US 23, 130–133, 137):
 * - No máximo um PTS por Caso (`id` = `casoId`), criado e editado apenas quando o Caso está em
 *   `EM_ACOMPANHAMENTO`, por um Profissional da UBS do Caso (qualquer eSF) ou pela Equipe do Caso
 *   (Profissional de Referência ou Matriciador), via `casoVisivel`.
 * - Rascunho aceita campos vazios; definitivo exige os 5 campos obrigatórios. Limites conferidos
 *   em ambos. Não há versões: vale a última gravação, com carimbo de criação e alteração (RNF06).
 * - Fica só para leitura quando o Caso é `CONCLUIDO`, e o Coordenador da RAPS lê todos sem poder
 *   alterar nada.
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { casoParaLeitura, type CasoParaLeitura } from '../caso/leitura'
import { rotuloDoEstado, type EstadoDoCaso, type MotivoDaConclusao } from '../caso/maquina-de-estados'
import { casos, type Caso } from '../caso/repositorio'
import { casoVisivel } from '../caso/visibilidade'
import { contas, type Conta } from '../contas/repositorio'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { regioes, unidades } from '../organizacao/repositorio'
import { registros } from '../registro/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { projetosTerapeuticos, type CamposDoPts, type Pts, type SituacaoDoPts } from './repositorio'
import {
  CODIGOS_DO_PTS,
  errosDoPtsDefinitivo,
  errosDoRascunhoDoPts,
  LIMITES_DO_PTS,
  ptsVazio,
  ROTULO_DA_SITUACAO_DO_PTS,
  situacaoDosCamposDoPts,
  type SituacaoDoCampoDoPts,
} from './validacao'

export type * from './repositorio'
export { CAMPOS_DO_PTS, CODIGOS_DO_PTS, LIMITES_DO_PTS, ROTULO_DA_SITUACAO_DO_PTS } from './validacao'
export type { DefinicaoDoCampoDoPts, SituacaoDoCampoDoPts } from './validacao'

export interface CarimboDoPts {
  por: string
  em: string
}

/** O PTS de um Caso, como a tela do formulário e o cartão no Caso o consomem. */
export interface PtsDoCasoParaLeitura {
  casoId: string
  protocolo: string | null
  usuarioSus: string
  ubs: string
  esf: string | null
  equipe: string | null
  regiao: string
  estadoDoCaso: EstadoDoCaso
  motivoDaConclusao: MotivoDaConclusao | null
  rotuloDoEstadoDoCaso: string
  /** `true` quando o Registro do encontro marcou "Construir PTS = Sim". */
  optouPorPtsNoEncontro: boolean
  /** `true` quando já houve ao menos uma gravação (rascunho ou definitivo). */
  existe: boolean
  /** `null` enquanto ninguém salvou o PTS ainda. */
  situacao: SituacaoDoPts | null
  rotuloDaSituacao: string
  /** `true` quando a Conta pode criar/editar o PTS agora (UBS/Equipe do Caso em `EM_ACOMPANHAMENTO`). */
  editavel: boolean
  /** Explicação quando `editavel` é `false`. */
  motivoSomenteLeitura: string | null
  campos: CamposDoPts
  situacaoDosCampos: SituacaoDoCampoDoPts[]
  criado: CarimboDoPts | null
  ultimaAlteracao: CarimboDoPts | null
  limites: typeof LIMITES_DO_PTS
}

/** Uma linha da tabela do menu "PTS" (US 133, US 23). */
export interface ItemDaListaDePts {
  casoId: string
  protocolo: string | null
  usuarioSus: string
  ubs: string
  equipe: string | null
  regiao: string
  estadoDoCaso: EstadoDoCaso
  motivoDaConclusao: MotivoDaConclusao | null
  rotuloDoEstadoDoCaso: string
  situacao: SituacaoDoPts
  rotuloDaSituacao: string
  editavel: boolean
  criado: CarimboDoPts
  ultimaAlteracao: CarimboDoPts
}

/** Caso em `EM_ACOMPANHAMENTO` com "Construir PTS = Sim" no Registro, ainda sem PTS salvo. */
export interface CasoAguardandoPts {
  casoId: string
  protocolo: string | null
  usuarioSus: string
  ubs: string
  equipe: string | null
  regiao: string
  alteradoEm: string
}

export interface ListaDePts {
  itens: ItemDaListaDePts[]
  pendentes: CasoAguardandoPts[]
}

export interface EntradaDoPts {
  casoId: string
  campos: CamposDoPts
}

const PERFIS_QUE_EDITAM = ['PROFISSIONAL_UBS', 'PROFISSIONAL_REFERENCIA', 'MATRICIADOR'] as const
const PERFIS_QUE_LEEM = [...PERFIS_QUE_EDITAM, 'COORDENADOR_RAPS'] as const

const nomeDaConta = (ctx: Contexto, contaId: string) => contas.obter(ctx, contaId)?.nome ?? 'Conta removida'

const iniciaisEIdade = (usuario: CasoParaLeitura['usuarioSus']) =>
  usuario ? `${usuario.iniciais} (${usuario.idade} ${usuario.idade === 1 ? 'ano' : 'anos'})` : '—'

function regiaoDoCaso(ctx: Contexto, caso: Caso): string {
  const regiaoId = unidades.obter(ctx, caso.ubsId)?.regiaoId ?? ''
  return regioes.obter(ctx, regiaoId)?.nome ?? ''
}

function camposGravados(pts: Pts | undefined): CamposDoPts {
  if (!pts) return ptsVazio()
  return {
    diagnostico: pts.diagnostico,
    objetivosDoCuidado: pts.objetivosDoCuidado,
    metasEAcoes: pts.metasEAcoes,
    responsabilidades: pts.responsabilidades,
    avaliacaoERevisao: pts.avaliacaoERevisao,
  }
}

function rotuloDoEstadoParaConta(conta: Conta, estado: EstadoDoCaso, motivo: MotivoDaConclusao | null): string {
  if (conta.perfil === 'COORDENADOR_RAPS' && estado === 'AGUARDANDO_INFORMACOES') return 'Aguardando a UBS'
  return rotuloDoEstado(estado, motivo)
}

function motivoBloqueio(conta: Conta, caso: Caso): string | null {
  if (conta.perfil === 'COORDENADOR_RAPS') return 'Consulta da Coordenação da RAPS: o PTS é só para leitura.'
  if (caso.estado === 'CONCLUIDO') return 'O Caso foi concluído: o PTS é só para leitura.'
  if (caso.estado !== 'EM_ACOMPANHAMENTO') return 'O PTS só pode ser criado ou editado quando o Caso está Em acompanhamento.'
  return null
}

function optouPorPts(ctx: Contexto, casoId: string): boolean {
  return registros.obter(ctx, casoId)?.encerramento.construirPts === 'SIM'
}

function criar(ctx: Contexto) {
  function paraLeitura(conta: Conta, caso: Caso): PtsDoCasoParaLeitura {
    const leitura = casoParaLeitura(ctx, caso)
    const gravado = projetosTerapeuticos.obter(ctx, caso.id)
    const campos = camposGravados(gravado)
    const motivo = motivoBloqueio(conta, caso)
    return {
      casoId: caso.id,
      protocolo: caso.protocolo,
      usuarioSus: iniciaisEIdade(leitura.usuarioSus),
      ubs: leitura.ubs.nome,
      esf: leitura.esf?.nome ?? null,
      equipe: leitura.equipe?.nome ?? null,
      regiao: regiaoDoCaso(ctx, caso),
      estadoDoCaso: caso.estado,
      motivoDaConclusao: caso.motivoDaConclusao,
      rotuloDoEstadoDoCaso: rotuloDoEstadoParaConta(conta, caso.estado, caso.motivoDaConclusao),
      optouPorPtsNoEncontro: optouPorPts(ctx, caso.id),
      existe: Boolean(gravado),
      situacao: gravado?.situacao ?? null,
      rotuloDaSituacao: gravado ? ROTULO_DA_SITUACAO_DO_PTS[gravado.situacao] : 'Não iniciado',
      editavel: motivo === null,
      motivoSomenteLeitura: motivo,
      campos,
      situacaoDosCampos: situacaoDosCamposDoPts(campos),
      criado: gravado ? { por: nomeDaConta(ctx, gravado.criadoPor), em: gravado.criadoEm } : null,
      ultimaAlteracao: gravado ? { por: nomeDaConta(ctx, gravado.alteradoPor), em: gravado.alteradoEm } : null,
      limites: LIMITES_DO_PTS,
    }
  }

  function salvar(sessao: Sessao, { casoId, campos }: EntradaDoPts, situacao: SituacaoDoPts): Resultado<PtsDoCasoParaLeitura> {
    const autorizacao = autorizar(ctx, sessao, PERFIS_QUE_EDITAM)
    if (!autorizacao.ok) return autorizacao
    const conta = autorizacao.dados
    const acesso = casoVisivel(ctx, conta, casoId)
    if (!acesso.ok) return acesso
    const caso = acesso.dados

    if (caso.estado === 'CONCLUIDO') {
      return falha(CODIGOS_DO_PTS.PTS_SO_PARA_LEITURA, 'O Caso foi concluído: o PTS agora é só para leitura.')
    }
    if (caso.estado !== 'EM_ACOMPANHAMENTO') {
      return falha(CODIGOS_DO_PTS.PTS_SO_PARA_LEITURA, 'O PTS só pode ser criado ou editado quando o Caso está Em acompanhamento.')
    }

    const erros = situacao === 'DEFINITIVO' ? errosDoPtsDefinitivo(campos) : errosDoRascunhoDoPts(campos)
    const total = Object.keys(erros).length
    if (total > 0) {
      return falha(
        CODIGOS.CAMPOS_INVALIDOS,
        total === 1 ? 'Corrija o campo indicado para salvar o PTS.' : `Corrija os ${total} campos indicados para salvar o PTS.`,
        erros,
      )
    }

    const anterior = projetosTerapeuticos.obter(ctx, casoId)
    const em = agora(ctx)
    projetosTerapeuticos.gravar(ctx, {
      id: casoId,
      casoId,
      situacao,
      diagnostico: campos.diagnostico,
      objetivosDoCuidado: campos.objetivosDoCuidado,
      metasEAcoes: campos.metasEAcoes,
      responsabilidades: campos.responsabilidades,
      avaliacaoERevisao: campos.avaliacaoERevisao,
      criadoEm: anterior?.criadoEm ?? em,
      criadoPor: anterior?.criadoPor ?? conta.id,
      alteradoEm: em,
      alteradoPor: conta.id,
    })

    return sucesso(paraLeitura(conta, caso))
  }

  return {
    /**
     * US 133, US 23: lista os PTS dos Casos visíveis para a Conta, da alteração mais recente à mais
     * antiga, e os Casos em acompanhamento que optaram por PTS na Reunião e ainda aguardam o
     * primeiro salvamento.
     */
    listar(sessao: Sessao): Resultado<ListaDePts> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_QUE_LEEM)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados

      const visiveis = casos.listar(ctx).filter((caso) => casoVisivel(ctx, conta, caso.id).ok)
      const itens: ItemDaListaDePts[] = []
      const pendentes: CasoAguardandoPts[] = []

      for (const caso of visiveis) {
        const leitura = casoParaLeitura(ctx, caso)
        const gravado = projetosTerapeuticos.obter(ctx, caso.id)
        if (gravado) {
          itens.push({
            casoId: caso.id,
            protocolo: caso.protocolo,
            usuarioSus: iniciaisEIdade(leitura.usuarioSus),
            ubs: leitura.ubs.nome,
            equipe: leitura.equipe?.nome ?? null,
            regiao: regiaoDoCaso(ctx, caso),
            estadoDoCaso: caso.estado,
            motivoDaConclusao: caso.motivoDaConclusao,
            rotuloDoEstadoDoCaso: rotuloDoEstadoParaConta(conta, caso.estado, caso.motivoDaConclusao),
            situacao: gravado.situacao,
            rotuloDaSituacao: ROTULO_DA_SITUACAO_DO_PTS[gravado.situacao],
            editavel: motivoBloqueio(conta, caso) === null,
            criado: { por: nomeDaConta(ctx, gravado.criadoPor), em: gravado.criadoEm },
            ultimaAlteracao: { por: nomeDaConta(ctx, gravado.alteradoPor), em: gravado.alteradoEm },
          })
        } else if (caso.estado === 'EM_ACOMPANHAMENTO' && optouPorPts(ctx, caso.id)) {
          pendentes.push({
            casoId: caso.id,
            protocolo: caso.protocolo,
            usuarioSus: iniciaisEIdade(leitura.usuarioSus),
            ubs: leitura.ubs.nome,
            equipe: leitura.equipe?.nome ?? null,
            regiao: regiaoDoCaso(ctx, caso),
            alteradoEm: caso.alteradoEm,
          })
        }
      }

      itens.sort((a, b) => b.ultimaAlteracao.em.localeCompare(a.ultimaAlteracao.em))
      pendentes.sort((a, b) => b.alteradoEm.localeCompare(a.alteradoEm))

      return sucesso({ itens, pendentes })
    },

    /** US 23, 131, 132, 137: abre o PTS de um Caso visível para leitura ou edição. */
    ptsDoCaso(sessao: Sessao, casoId: string): Resultado<PtsDoCasoParaLeitura> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_QUE_LEEM)
      if (!autorizacao.ok) return autorizacao
      const acesso = casoVisivel(ctx, autorizacao.dados, casoId)
      if (!acesso.ok) return acesso
      return sucesso(paraLeitura(autorizacao.dados, acesso.dados))
    },

    /** US 132: salva o PTS como rascunho em `EM_ACOMPANHAMENTO` (campos vazios aceitos; limites conferidos). */
    salvarRascunho(sessao: Sessao, entrada: EntradaDoPts): Resultado<PtsDoCasoParaLeitura> {
      return salvar(sessao, entrada, 'RASCUNHO')
    },

    /** US 131: salva o PTS como definitivo em `EM_ACOMPANHAMENTO` (todos os 5 campos obrigatórios e dentro do limite). */
    salvarDefinitivo(sessao: Sessao, entrada: EntradaDoPts): Resultado<PtsDoCasoParaLeitura> {
      return salvar(sessao, entrada, 'DEFINITIVO')
    },
  }
}

export const area = definirArea('pts', criar)

declare module '../nucleo/areas' {
  interface Areas {
    pts: ReturnType<typeof criar>
  }
}
