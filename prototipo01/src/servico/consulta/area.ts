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
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { paraLeituraCompleta, type Modalidade, type ReuniaoParaLeitura } from '../reuniao/area'
import { ROTULO_DO_ESTADO_DA_REUNIAO, type EstadoDaReuniao } from '../reuniao/maquina-de-estados'
import { reunioes as colecaoDeReunioes, type Reuniao } from '../reuniao/repositorio'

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

/** Uma linha da lista de Reuniões da rede (US 23). */
export interface ReuniaoNaConsulta {
  reuniaoId: string
  regiao: string
  equipe: string
  data: string
  inicio: string
  fimPrevisto: string | null
  inicioReal: string | null
  fimReal: string | null
  modalidade: Modalidade
  local: string | null
  estado: EstadoDaReuniao
  rotuloDoEstado: string
  totalDeCasos: number
  /** `true` quando a Reunião já foi iniciada ou encerrada (tem Ata para ler). */
  temAta: boolean
}

export interface FiltroDeReunioes {
  regiaoId?: string
  equipeId?: string
  estado?: EstadoDaReuniao
}

export interface OpcoesDeReunioes {
  regioes: { id: string; nome: string }[]
  equipes: { id: string; nome: string; regiaoId: string }[]
  estados: { valor: EstadoDaReuniao; rotulo: string }[]
}

export interface ConsultaDeReunioes {
  opcoes: OpcoesDeReunioes
  reunioes: ReuniaoNaConsulta[]
}

/** A Reunião aberta pelo Coordenador da RAPS, com a Região e todos os Casos, só para leitura (US 23). */
export interface ReuniaoDaConsulta extends ReuniaoParaLeitura {
  regiao: { id: string; nome: string }
}

const ESTADOS_DA_REUNIAO: readonly EstadoDaReuniao[] = ['AGENDADA', 'EM_ANDAMENTO', 'REALIZADA', 'CANCELADA']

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

function regiaoDaReuniao(ctx: Contexto, reuniao: Reuniao) {
  const capsId = equipesDeMatriciamento.obter(ctx, reuniao.equipeId)?.capsId ?? ''
  const regiao = regioes.obter(ctx, unidades.obter(ctx, capsId)?.regiaoId ?? '')
  return { id: regiao?.id ?? '', nome: regiao?.nome ?? '' }
}

function reuniaoNaConsulta(ctx: Contexto, reuniao: Reuniao): ReuniaoNaConsulta {
  const leitura = paraLeituraCompleta(ctx, reuniao)
  return {
    reuniaoId: reuniao.id,
    regiao: regiaoDaReuniao(ctx, reuniao).nome,
    equipe: leitura.equipe.nome,
    data: leitura.data,
    inicio: leitura.inicio,
    fimPrevisto: leitura.fimPrevisto,
    inicioReal: leitura.inicioReal,
    fimReal: leitura.fimReal,
    modalidade: leitura.modalidade,
    local: leitura.local,
    estado: leitura.estado,
    rotuloDoEstado: leitura.rotuloDoEstado,
    totalDeCasos: leitura.casos.length,
    temAta: reuniao.estado === 'EM_ANDAMENTO' || reuniao.estado === 'REALIZADA',
  }
}

function passaNoFiltroDeReuniao(ctx: Contexto, reuniao: Reuniao, filtro: FiltroDeReunioes): boolean {
  if (filtro.regiaoId && regiaoDaReuniao(ctx, reuniao).id !== filtro.regiaoId) return false
  if (filtro.equipeId && reuniao.equipeId !== filtro.equipeId) return false
  if (filtro.estado && reuniao.estado !== filtro.estado) return false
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

    /** US 23: as Reuniões de todas as Regiões, da mais recente à mais antiga, só para consulta. */
    reunioes(sessao: Sessao, filtro: FiltroDeReunioes = {}): Resultado<ConsultaDeReunioes> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_DA_CONSULTA)
      if (!autorizacao.ok) return autorizacao
      const base = opcoes(ctx)
      return sucesso({
        opcoes: {
          regioes: base.regioes,
          equipes: base.equipes,
          estados: ESTADOS_DA_REUNIAO.map((valor) => ({ valor, rotulo: ROTULO_DO_ESTADO_DA_REUNIAO[valor] })),
        },
        reunioes: colecaoDeReunioes
          .listar(ctx)
          .filter((reuniao) => passaNoFiltroDeReuniao(ctx, reuniao, filtro))
          .sort((a, b) => `${b.data} ${b.inicio}`.localeCompare(`${a.data} ${a.inicio}`))
          .map((reuniao) => reuniaoNaConsulta(ctx, reuniao)),
      })
    },

    /** US 23: abre uma Reunião de qualquer Região só para leitura (com todos os Casos e acesso à Ata). */
    abrirReuniao(sessao: Sessao, reuniaoId: string): Resultado<ReuniaoDaConsulta> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_DA_CONSULTA)
      if (!autorizacao.ok) return autorizacao
      const reuniao = colecaoDeReunioes.obter(ctx, reuniaoId)
      if (!reuniao) return falha(CODIGOS.NAO_ENCONTRADO, 'Reunião de matriciamento não encontrada.')
      return sucesso({ ...paraLeituraCompleta(ctx, reuniao), regiao: regiaoDaReuniao(ctx, reuniao) })
    },
  }
}

export const area = definirArea('consulta', criar)

declare module '../nucleo/areas' {
  interface Areas {
    consulta: ReturnType<typeof criar>
  }
}
