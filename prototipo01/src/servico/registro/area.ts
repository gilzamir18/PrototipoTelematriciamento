/**
 * Registro do encontro (spec #1, "Registro do encontro"; ADR 0007; US 112–121, 127, 129): uma única
 * versão por Caso, salva como rascunho pela Equipe da Reunião e pelos participantes com Conta do
 * Caso enquanto ele está em discussão. Depois que o Caso é encerrado (`reuniao.encerrarCaso`), o
 * Registro fica só para leitura.
 *
 * A área é a mesma na Reunião presencial (tela da Reunião, tela do Caso da UBS) e na remota (sala).
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { casoVisivel } from '../caso/visibilidade'
import { contas, type Conta } from '../contas/repositorio'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import type { Disponibilidade } from '../reuniao/andamento'
import { ROTULO_DA_SITUACAO, transicionarReuniao, type SituacaoDoCaso } from '../reuniao/maquina-de-estados'
import { ehDaEquipeDaReuniao, participaDoCaso } from '../reuniao/participantes'
import { reunioes, type Reuniao } from '../reuniao/repositorio'
import { registros, type SecoesDoRegistro } from './repositorio'
import {
  CODIGOS_DO_REGISTRO,
  errosDoRegistro,
  LIMITES_DO_REGISTRO,
  pendenciasDoRegistro,
  SECOES,
  secoesDoCaso,
  situacaoDasSecoes,
  type SituacaoDaSecao,
} from './secoes'

export type * from './repositorio'
export type { SituacaoDaSecao } from './secoes'

/** O Registro do encontro de um Caso, como a tela o mostra. */
export interface RegistroParaLeitura {
  casoId: string
  reuniaoId: string
  /** `AAAA-MM-DD`: nenhum prazo de Encaminhamento pode ser anterior a ela. */
  dataDaReuniao: string
  situacaoDoCaso: SituacaoDoCaso
  rotuloDaSituacao: string
  /** A Conta pode salvar o rascunho agora. */
  editavel: boolean
  secoes: SecoesDoRegistro
  situacaoDasSecoes: SituacaoDaSecao[]
  /** Tudo o que falta para encerrar o Caso, campo → mensagem. */
  pendencias: Record<string, string>
  /** Quem alterou por último e quando (RNF06); `null` enquanto ninguém salvou. */
  ultimaAlteracao: { por: string; em: string } | null
  /** A Conta é da Equipe da Reunião, que conduz o andamento e encerra o Caso. */
  daEquipeDaReuniao: boolean
  /** "Encerrar Caso" para a Conta: disponível, ou por que não (US 121). */
  encerrar: Disponibilidade
  limites: typeof LIMITES_DO_REGISTRO
}

export interface RascunhoDoRegistro {
  casoId: string
  /** As seções enviadas substituem as gravadas; as ausentes ficam como estão. */
  secoes: Partial<SecoesDoRegistro>
}

const PERFIS_QUE_EDITAM = ['PROFISSIONAL_UBS', 'PROFISSIONAL_REFERENCIA', 'MATRICIADOR'] as const
const PERFIS_QUE_LEEM = [...PERFIS_QUE_EDITAM, 'COORDENADOR_RAPS'] as const

/** A Reunião em que o Caso está ou esteve em discussão: só ela tem o Registro dele. */
function reuniaoDaDiscussao(ctx: Contexto, casoId: string): { reuniao: Reuniao; situacao: SituacaoDoCaso } | null {
  for (const reuniao of reunioes.listar(ctx)) {
    if (reuniao.estado === 'CANCELADA') continue
    const item = reuniao.casos.find((caso) => caso.casoId === casoId)
    if (item && (item.situacao === 'EM_DISCUSSAO' || item.situacao === 'ENCERRADO')) return { reuniao, situacao: item.situacao }
  }
  return null
}

function titulosPendentes(situacao: SituacaoDaSecao[]): string {
  return situacao
    .filter((secao) => Object.keys(secao.pendencias).length > 0)
    .map((secao) => secao.titulo)
    .join(', ')
}

function disponibilidadeDoEncerramento(
  ctx: Contexto,
  conta: Conta,
  reuniao: Reuniao,
  situacao: SituacaoDoCaso,
  secoes: SituacaoDaSecao[],
): Disponibilidade {
  if (situacao !== 'EM_DISCUSSAO') return { disponivel: false, motivo: 'O Caso já foi encerrado na Reunião.' }
  if (!ehDaEquipeDaReuniao(ctx, conta, reuniao)) {
    return { disponivel: false, motivo: 'Encerrar o Caso cabe à Equipe da Reunião (Profissional de Referência e composição).' }
  }
  const reuniaoAceita = transicionarReuniao(reuniao.estado, 'ENCERRAR_CASO')
  if (!reuniaoAceita.ok) return { disponivel: false, motivo: reuniaoAceita.erro.mensagem }
  const pendentes = titulosPendentes(secoes)
  if (pendentes) {
    return { disponivel: false, motivo: `Para encerrar o Caso, preencha as seções obrigatórias do Registro do encontro: ${pendentes}.` }
  }
  return { disponivel: true }
}

function criar(ctx: Contexto) {
  function paraLeitura(conta: Conta, casoId: string, reuniao: Reuniao, situacao: SituacaoDoCaso): RegistroParaLeitura {
    const secoes = secoesDoCaso(ctx, casoId)
    const gravado = registros.obter(ctx, casoId)
    const situacaoDasSecoesDoCaso = situacaoDasSecoes(secoes)
    return {
      casoId,
      reuniaoId: reuniao.id,
      dataDaReuniao: reuniao.data,
      situacaoDoCaso: situacao,
      rotuloDaSituacao: ROTULO_DA_SITUACAO[situacao],
      editavel: situacao === 'EM_DISCUSSAO' && participaDoCaso(ctx, conta, reuniao, casoId),
      secoes,
      situacaoDasSecoes: situacaoDasSecoesDoCaso,
      pendencias: pendenciasDoRegistro(secoes),
      ultimaAlteracao: gravado
        ? { por: contas.obter(ctx, gravado.alteradoPor)?.nome ?? 'Conta removida', em: gravado.alteradoEm }
        : null,
      daEquipeDaReuniao: ehDaEquipeDaReuniao(ctx, conta, reuniao),
      encerrar: disponibilidadeDoEncerramento(ctx, conta, reuniao, situacao, situacaoDasSecoesDoCaso),
      limites: LIMITES_DO_REGISTRO,
    }
  }

  return {
    /**
     * US 112, 127: o Registro do encontro do Caso, para quem vê o Caso, ou `null` se a discussão dele
     * ainda não foi aberta numa Reunião.
     */
    registroDoCaso(sessao: Sessao, casoId: string): Resultado<RegistroParaLeitura | null> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_QUE_LEEM)
      if (!autorizacao.ok) return autorizacao
      const acesso = casoVisivel(ctx, autorizacao.dados, casoId)
      if (!acesso.ok) return acesso
      const discussao = reuniaoDaDiscussao(ctx, casoId)
      if (!discussao) return sucesso(null)
      return sucesso(paraLeitura(autorizacao.dados, casoId, discussao.reuniao, discussao.situacao))
    },

    /**
     * US 113–120: "Salvar rascunho". Só a Equipe da Reunião e os Profissionais da UBS que participam
     * do Caso, e só enquanto ele está em discussão. Aceita seção incompleta, mas recusa valor
     * inválido (`CAMPOS_INVALIDOS`). Carimba quem alterou e quando.
     */
    salvarRascunho(sessao: Sessao, { casoId, secoes }: RascunhoDoRegistro): Resultado<RegistroParaLeitura> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_QUE_EDITAM)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const acesso = casoVisivel(ctx, conta, casoId)
      if (!acesso.ok) return acesso
      const discussao = reuniaoDaDiscussao(ctx, casoId)
      if (!discussao) {
        return falha(CODIGOS_DO_REGISTRO.REGISTRO_SO_PARA_LEITURA, 'O Registro do encontro só é preenchido com o Caso em discussão na Reunião.')
      }
      const { reuniao, situacao } = discussao
      if (!participaDoCaso(ctx, conta, reuniao, casoId)) {
        return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: só os participantes do Caso preenchem o Registro do encontro.')
      }
      if (situacao !== 'EM_DISCUSSAO') {
        return falha(CODIGOS_DO_REGISTRO.REGISTRO_SO_PARA_LEITURA, 'O Caso já foi encerrado: o Registro do encontro agora é só para leitura.')
      }
      const campos = errosDoRegistro(secoes, reuniao.data)
      const total = Object.keys(campos).length
      if (total > 0) {
        return falha(
          CODIGOS.CAMPOS_INVALIDOS,
          total === 1 ? 'Corrija o campo indicado para salvar.' : `Corrija os ${total} campos indicados para salvar.`,
          campos,
        )
      }

      const anterior = registros.obter(ctx, casoId)
      const em = agora(ctx)
      registros.gravar(ctx, {
        id: casoId,
        casoId,
        reuniaoId: reuniao.id,
        ...secoesDoCaso(ctx, casoId),
        ...Object.fromEntries(SECOES.filter(({ secao }) => secoes[secao]).map(({ secao }) => [secao, secoes[secao]])),
        criadoEm: anterior?.criadoEm ?? em,
        criadoPor: anterior?.criadoPor ?? conta.id,
        alteradoEm: em,
        alteradoPor: conta.id,
      })
      return sucesso(paraLeitura(conta, casoId, reuniao, situacao))
    },
  }
}

export const area = definirArea('registro', criar)

declare module '../nucleo/areas' {
  interface Areas {
    registro: ReturnType<typeof criar>
  }
}
