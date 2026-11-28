/**
 * Consulta do Coordenador da RAPS (spec #1, US 23, 24): os Casos e as Solicitações de todas as
 * Regiões, só para leitura. Quem vê cada Caso é a regra única `casoVisivel`; esta área não grava nada.
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { casoParaLeitura, type CasoParaLeitura } from '../caso/leitura'
import { rotuloDoEstado, type EstadoDoCaso, type MotivoDaConclusao } from '../caso/maquina-de-estados'
import { casos, type Caso } from '../caso/repositorio'
import { casoVisivel } from '../caso/visibilidade'
import type { Conta } from '../contas/repositorio'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { definirArea } from '../nucleo/areas'
import type { Contexto } from '../nucleo/contexto'
import { regioes, unidades } from '../organizacao/repositorio'
import { sucesso, type Resultado } from '../resultado'

/** Uma linha da lista de Casos da rede. */
export interface CasoNaConsulta {
  casoId: string
  protocolo: string | null
  regiao: string
  ubs: string
  /** Serviço matriciador, pelo nome do CAPS; `null` num rascunho que ainda não o escolheu. */
  equipe: string | null
  /** Iniciais e idade: "R.C.B. (55 anos)". */
  usuarioSus: string
  dataDaSolicitacao: string | null
  estado: EstadoDoCaso
  motivoDaConclusao: MotivoDaConclusao | null
  rotuloDoEstado: string
  alteradoEm: string
}

/** Filtros da lista (US 24); sem filtro, todos os Casos visíveis. */
export interface FiltroDaConsulta {
  regiaoId?: string
  ubsId?: string
  equipeId?: string
  estado?: EstadoDoCaso
}

export interface OpcoesDaConsulta {
  regioes: { id: string; nome: string }[]
  ubs: { id: string; nome: string; regiaoId: string }[]
  /** Equipes de matriciamento ativas, pelo nome do CAPS. */
  equipes: { id: string; nome: string; regiaoId: string }[]
  estados: { valor: EstadoDoCaso; rotulo: string }[]
}

export interface ConsultaDeCasos {
  opcoes: OpcoesDaConsulta
  casos: CasoNaConsulta[]
}

/**
 * O Caso aberto pelo Coordenador (US 23): o mesmo Caso para leitura da UBS e da Equipe
 * (`casoParaLeitura`), com a Região. O Usuário do SUS aparece só por iniciais e idade (US 39), e
 * `proximaAcao`, que é da UBS, fica nula.
 */
export interface CasoDaConsulta extends CasoParaLeitura {
  regiao: { id: string; nome: string }
}

const PERFIS_DA_CONSULTA = ['COORDENADOR_RAPS'] as const

const ESTADOS: readonly EstadoDoCaso[] = [
  'RASCUNHO',
  'ENVIADO',
  'EM_ANALISE',
  'AGUARDANDO_INFORMACOES',
  'REUNIAO_AGENDADA',
  'EM_ACOMPANHAMENTO',
  'CONCLUIDO',
]

/** O estado como o Coordenador o vê: o da UBS, menos o "Aguardando sua resposta", que é dela. */
function rotuloParaACoordenacao(estado: EstadoDoCaso, motivo: MotivoDaConclusao | null): string {
  return estado === 'AGUARDANDO_INFORMACOES' ? 'Aguardando a UBS' : rotuloDoEstado(estado, motivo)
}

function opcoes(ctx: Contexto): OpcoesDaConsulta {
  const ativas = regioes.listar(ctx).filter((regiao) => regiao.ativa)
  const ativa = (regiaoId: string) => ativas.some((regiao) => regiao.id === regiaoId)
  const porNome = <T extends { nome: string }>(a: T, b: T) => a.nome.localeCompare(b.nome, 'pt-BR')
  return {
    regioes: ativas.map(({ id, nome }) => ({ id, nome })).sort(porNome),
    ubs: unidades
      .listar(ctx)
      .filter((unidade) => unidade.tipo === 'UBS' && unidade.ativa && ativa(unidade.regiaoId))
      .map(({ id, nome, regiaoId }) => ({ id, nome, regiaoId }))
      .sort(porNome),
    equipes: equipesDeMatriciamento
      .listar(ctx)
      .filter((equipe) => equipe.ativa)
      .flatMap((equipe) => {
        const caps = unidades.obter(ctx, equipe.capsId)
        return caps && ativa(caps.regiaoId) ? [{ id: equipe.id, nome: caps.nome, regiaoId: caps.regiaoId }] : []
      })
      .sort(porNome),
    estados: ESTADOS.map((valor) => ({
      valor,
      rotulo: valor === 'CONCLUIDO' ? 'Concluída ou devolvida' : rotuloParaACoordenacao(valor, null),
    })),
  }
}

const iniciaisEIdade = (usuario: CasoParaLeitura['usuarioSus']) =>
  usuario ? `${usuario.iniciais} (${usuario.idade} ${usuario.idade === 1 ? 'ano' : 'anos'})` : '—'

function regiaoDoCaso(ctx: Contexto, caso: Caso) {
  const regiao = regioes.obter(ctx, unidades.obter(ctx, caso.ubsId)?.regiaoId ?? '')
  return { id: regiao?.id ?? '', nome: regiao?.nome ?? '' }
}

function naConsulta(ctx: Contexto, caso: Caso): CasoNaConsulta {
  const leitura = casoParaLeitura(ctx, caso)
  return {
    casoId: caso.id,
    protocolo: caso.protocolo,
    regiao: regiaoDoCaso(ctx, caso).nome,
    ubs: leitura.ubs.nome,
    equipe: leitura.equipe?.nome ?? null,
    usuarioSus: iniciaisEIdade(leitura.usuarioSus),
    dataDaSolicitacao: leitura.dataDaSolicitacao,
    estado: caso.estado,
    motivoDaConclusao: caso.motivoDaConclusao,
    rotuloDoEstado: rotuloParaACoordenacao(caso.estado, caso.motivoDaConclusao),
    alteradoEm: caso.alteradoEm,
  }
}

function passaNoFiltro(ctx: Contexto, caso: Caso, filtro: FiltroDaConsulta): boolean {
  if (filtro.regiaoId && regiaoDoCaso(ctx, caso).id !== filtro.regiaoId) return false
  if (filtro.ubsId && caso.ubsId !== filtro.ubsId) return false
  if (filtro.equipeId && caso.solicitacao.identificacao.equipeId !== filtro.equipeId) return false
  if (filtro.estado && caso.estado !== filtro.estado) return false
  return true
}

const visiveis = (ctx: Contexto, conta: Conta) => casos.listar(ctx).filter((caso) => casoVisivel(ctx, conta, caso.id).ok)

function criar(ctx: Contexto) {
  return {
    /** US 23, 24: os Casos de todas as Regiões, da alteração mais recente à mais antiga. */
    casos(sessao: Sessao, filtro: FiltroDaConsulta = {}): Resultado<ConsultaDeCasos> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_DA_CONSULTA)
      if (!autorizacao.ok) return autorizacao
      return sucesso({
        opcoes: opcoes(ctx),
        casos: visiveis(ctx, autorizacao.dados)
          .filter((caso) => passaNoFiltro(ctx, caso, filtro))
          .sort((a, b) => b.alteradoEm.localeCompare(a.alteradoEm))
          .map((caso) => naConsulta(ctx, caso)),
      })
    },

    /** US 23: abre um Caso de qualquer Região só para leitura; não muda nada no Caso. */
    abrirCaso(sessao: Sessao, casoId: string): Resultado<CasoDaConsulta> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_DA_CONSULTA)
      if (!autorizacao.ok) return autorizacao
      const acesso = casoVisivel(ctx, autorizacao.dados, casoId)
      if (!acesso.ok) return acesso
      const caso = acesso.dados
      const leitura = casoParaLeitura(ctx, caso)
      return sucesso({
        ...leitura,
        rotuloDoEstado: rotuloParaACoordenacao(caso.estado, caso.motivoDaConclusao),
        proximaAcao: null,
        solicitacao: { ...leitura.solicitacao, identificacao: { ...leitura.solicitacao.identificacao, usuarioSusId: null } },
        regiao: regiaoDoCaso(ctx, caso),
      })
    },
  }
}

export const area = definirArea('consulta', criar)

declare module '../nucleo/areas' {
  interface Areas {
    consulta: ReturnType<typeof criar>
  }
}
