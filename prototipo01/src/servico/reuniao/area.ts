/**
 * Reunião de matriciamento (spec #1, "Reunião de matriciamento"; US 83–89, 92–95, 101, 102): o
 * agendamento de uma nova Reunião com um Caso, a Agenda e os detalhes do agendamento.
 *
 * A Reunião muda só por `reuniao/aplicar.ts` (máquina de estados da Reunião e da situação de cada
 * Caso nela) e o Caso, só por `caso/aplicar.ts`.
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { aplicar } from '../caso/aplicar'
import { casoParaLeitura } from '../caso/leitura'
import { perfisDaAcao } from '../caso/maquina-de-estados'
import { casos, type ClassificacaoDeRisco } from '../caso/repositorio'
import { casoVisivel } from '../caso/visibilidade'
import { contas, type Conta } from '../contas/repositorio'
import { equipesDeMatriciamento, type EquipeDeMatriciamento } from '../equipe/repositorio'
import { definirArea } from '../nucleo/areas'
import type { Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { unidades } from '../organizacao/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { notificarCasoIncluidoNaReuniao, notificarNovaReuniaoAgendada } from '../notificacoes/emitir'
import { operacoesDeAlteracao } from './alteracao'
import { operacoesDoAndamento } from './andamento'
import { criarReuniao, incluirNaReuniao } from './aplicar'
import { operacoesDaAta } from './ata'
import { operacoesDaSala } from './sala'
import { avisosDeConflito, type AvisoDeConflito } from './conflitos'
import { somarMinutos, emMinutos } from './horarios'
import {
  perfisDaAcaoNaReuniao,
  ROTULO_DA_SITUACAO,
  ROTULO_DO_ESTADO_DA_REUNIAO,
  type EstadoDaReuniao,
  type SituacaoDoCaso,
} from './maquina-de-estados'
import {
  DURACAO_PADRAO_EM_MINUTOS,
  errosDaReuniao,
  errosDoCasoNaReuniao,
  errosDoCasoNaReuniaoAgendada,
  mensagemDosCampos,
} from './validacao'
import { contasDaUbsNoCaso, ehDaEquipeDaReuniao } from './participantes'
import { reunioes, type CasoNaReuniao, type Modalidade, type ParticipantesDoCaso, type Reuniao } from './repositorio'

export type { Modalidade, ParticipantesDoCaso } from './repositorio'
export type { EstadoDaReuniao, SituacaoDoCaso } from './maquina-de-estados'
export type { AvisoDeConflito } from './conflitos'
export type { AlteracaoDeComposicao, AlteracaoDeHorarioDoCaso, OpcoesDeAlteracao, Reagendamento } from './alteracao'
export type { AtaParaLeitura, CasoDiscutidoNaAta, CasoNaAta, RascunhoDaAta } from './ata'
export type {
  CasoDoParticipanteNaSala,
  InformacoesDoCasoNaSala,
  ParticipanteNaSala,
  SalaDoTelematriciamento,
} from './sala'
export { CODIGOS_DA_SALA } from './sala'

/** O que o modal "Agendar reunião de matriciamento" envia ao criar uma nova Reunião (págs. 19–20). */
export interface NovaReuniao {
  casoId: string
  modalidade: Modalidade | null
  /** Obrigatório no presencial; ignorado no remoto. */
  local: string
  /** `AAAA-MM-DD`. */
  data: string
  /** `HH:MM`, em Brasília. */
  inicio: string
  /** Ids das Contas dos Matriciadores da Equipe. */
  composicao: string[]
  caso: {
    /** `HH:MM`, não anterior ao início da Reunião. */
    horario: string
    duracaoEmMinutos: number
    participantes: ParticipantesDoCaso
    objetivos: string
  }
}

/** O que o modal envia ao incluir o Caso numa Reunião AGENDADA da Equipe (US 83): só o Caso. */
export interface InclusaoDeCaso {
  casoId: string
  reuniaoId: string
  caso: NovaReuniao['caso']
}

/** A Reunião depois de agendar ou incluir um Caso, com os avisos de conflito de horário (US 91). */
export type ReuniaoAgendada = ReuniaoParaLeitura & { avisos: AvisoDeConflito[] }

/** Uma pessoa da Equipe da Reunião, pela categoria profissional (US 88). */
export interface PessoaDaReuniao {
  contaId: string
  nome: string
  categoriaProfissional: string
}

/** Um Caso como a Reunião o mostra. */
export interface CasoDaReuniao {
  casoId: string
  protocolo: string | null
  /** Classificação de risco da UBS (US 84). */
  classificacaoDeRisco: ClassificacaoDeRisco | null
  ubs: string
  /** Iniciais e idade: "J.O. (56 anos)". */
  usuarioSus: string
  /** Equipe solicitante (eSF). */
  esf: string | null
  horario: string
  duracaoEmMinutos: number
  /** Fim previsto da discussão do Caso, `HH:MM`. */
  fim: string
  participantes: ParticipantesDoCaso
  /** Os Profissionais da UBS que entram com a sua Conta: os da eSF do Caso, se "Equipe da UBS" está marcada. */
  participantesDaUbs: PessoaDaReuniao[]
  objetivos: string
  situacao: SituacaoDoCaso
  rotuloDaSituacao: string
  /** Início e fim reais da discussão do Caso (instantes ISO), registrados no andamento. */
  inicioReal: string | null
  fimReal: string | null
  /**
   * `true` se quem lê é um Profissional da UBS participante deste Caso e já pode ir para a sala (ou a
   * espera) do telematriciamento: Reunião remota agendada ou em andamento e Caso ainda não discutido.
   */
  podeAcessarSala: boolean
}

/** A Reunião como a Equipe a vê: todos os Casos. Para a UBS, só o Caso dela (US 103; spec "Privacidade entre Casos"). */
export interface ReuniaoParaLeitura {
  reuniaoId: string
  estado: EstadoDaReuniao
  rotuloDoEstado: string
  /** A Equipe participante, pelo nome do CAPS. */
  equipe: { id: string; nome: string }
  modalidade: Modalidade
  data: string
  inicio: string
  /** Fim do último Caso (US 92); `null` para a UBS, que não pode deduzir quantos Casos há. */
  fimPrevisto: string | null
  /**
   * Início e fim reais da Reunião (instantes ISO), registrados ao iniciar e ao encerrar; `null` para a
   * UBS, pelo mesmo motivo do `fimPrevisto` (a UBS vê o início e o fim reais do seu Caso).
   */
  inicioReal: string | null
  fimReal: string | null
  local: string | null
  /** O Profissional de Referência da Equipe. */
  profissionalDeReferencia: PessoaDaReuniao | null
  /** Os Matriciadores da composição. */
  composicao: PessoaDaReuniao[]
  casos: CasoDaReuniao[]
  /** `true` se quem lê é da Equipe da Reunião e ela é remota e está em andamento: entra na sala. */
  podeAcessarSala: boolean
}

/** O que o modal precisa para montar o formulário (US 87–89). */
export interface OpcoesDoAgendamento {
  /** Hoje em Brasília, `AAAA-MM-DD`: a data mínima. */
  hoje: string
  duracaoPadraoEmMinutos: number
  /** Os Matriciadores ativos da Equipe, para a composição. */
  matriciadores: PessoaDaReuniao[]
}

/** Estados em que a Reunião ainda acontece: é a Reunião "atual" de um Caso. */
const EM_CURSO: readonly EstadoDaReuniao[] = ['AGENDADA', 'EM_ANDAMENTO']
/** Situações em que o Caso ainda está vinculado ao agendamento da Reunião (não encerrado nem não discutido). */
const SITUACOES_AGENDADAS: readonly SituacaoDoCaso[] = ['AGUARDANDO', 'EM_DISCUSSAO']

type ContaDaEquipe = Extract<Conta, { perfil: 'PROFISSIONAL_REFERENCIA' | 'MATRICIADOR' }>

function pessoa(ctx: Contexto, contaId: string): PessoaDaReuniao {
  const conta = contas.obter(ctx, contaId)
  return { contaId, nome: conta?.nome ?? 'Conta removida', categoriaProfissional: conta?.categoriaProfissional ?? '' }
}

function profissionalDeReferencia(ctx: Contexto, equipe: EquipeDeMatriciamento | undefined): PessoaDaReuniao | null {
  const conta = equipe
    ? contas.listar(ctx).find((c) => c.perfil === 'PROFISSIONAL_REFERENCIA' && c.ativa && c.capsId === equipe.capsId)
    : undefined
  return conta ? pessoa(ctx, conta.id) : null
}

function participantesDaUbs(ctx: Contexto, item: CasoNaReuniao): PessoaDaReuniao[] {
  return contasDaUbsNoCaso(ctx, item).map((conta) => pessoa(ctx, conta.id))
}

const iniciaisEIdade = (usuario: { iniciais: string; idade: number } | null) =>
  usuario ? `${usuario.iniciais} (${usuario.idade} ${usuario.idade === 1 ? 'ano' : 'anos'})` : '—'

/** Para a UBS: a sala de um Caso se abre para os participantes dele enquanto ele não foi discutido. */
function ubsAcessaSala(ctx: Contexto, reuniao: Reuniao, item: CasoNaReuniao, leitor: Conta | undefined): boolean {
  return (
    !!leitor &&
    leitor.perfil === 'PROFISSIONAL_UBS' &&
    reuniao.modalidade === 'REMOTO' &&
    EM_CURSO.includes(reuniao.estado) &&
    SITUACOES_AGENDADAS.includes(item.situacao) &&
    contasDaUbsNoCaso(ctx, item).some((conta) => conta.id === leitor.id)
  )
}

function casoDaReuniao(ctx: Contexto, reuniao: Reuniao, item: CasoNaReuniao, leitor: Conta | undefined): CasoDaReuniao {
  const caso = casos.obter(ctx, item.casoId)
  const leitura = caso ? casoParaLeitura(ctx, caso) : null
  return {
    casoId: item.casoId,
    protocolo: leitura?.protocolo ?? null,
    classificacaoDeRisco: leitura?.classificacaoDeRisco ?? null,
    ubs: leitura?.ubs.nome ?? '',
    usuarioSus: iniciaisEIdade(leitura?.usuarioSus ?? null),
    esf: leitura?.esf?.nome ?? null,
    horario: item.horario,
    duracaoEmMinutos: item.duracaoEmMinutos,
    fim: somarMinutos(item.horario, item.duracaoEmMinutos),
    participantes: item.participantes,
    participantesDaUbs: participantesDaUbs(ctx, item),
    objetivos: item.objetivos,
    situacao: item.situacao,
    rotuloDaSituacao: ROTULO_DA_SITUACAO[item.situacao],
    inicioReal: item.inicioReal,
    fimReal: item.fimReal,
    podeAcessarSala: ubsAcessaSala(ctx, reuniao, item, leitor),
  }
}

/** O fim do último Caso da Reunião (US 92), ou `null` se não houver Casos. */
function fimPrevisto(reuniao: Reuniao): string | null {
  if (reuniao.casos.length === 0) return null
  const fim = Math.max(...reuniao.casos.map((item) => emMinutos(item.horario) + item.duracaoEmMinutos))
  return somarMinutos('00:00', fim)
}

/** A Reunião para leitura com todos os Casos e o fim previsto (para a Equipe e a Coordenação da RAPS). */
export function paraLeituraCompleta(ctx: Contexto, reuniao: Reuniao): ReuniaoParaLeitura {
  return paraLeitura(ctx, reuniao, () => true, true)
}

/**
 * A Reunião para leitura, só com os Casos de `casosVisiveis` (todos, para a Equipe; os da UBS, para a UBS).
 * Com o `leitor`, diz também se ele pode acessar a sala do telematriciamento (`podeAcessarSala`).
 */
function paraLeitura(
  ctx: Contexto,
  reuniao: Reuniao,
  casosVisiveis: (item: CasoNaReuniao) => boolean,
  comFim: boolean,
  leitor?: Conta,
): ReuniaoParaLeitura {
  const equipe = equipesDeMatriciamento.obter(ctx, reuniao.equipeId)
  const caps = equipe && unidades.obter(ctx, equipe.capsId)
  return {
    reuniaoId: reuniao.id,
    estado: reuniao.estado,
    rotuloDoEstado: ROTULO_DO_ESTADO_DA_REUNIAO[reuniao.estado],
    equipe: { id: reuniao.equipeId, nome: caps?.nome ?? '' },
    modalidade: reuniao.modalidade,
    data: reuniao.data,
    inicio: reuniao.inicio,
    fimPrevisto: comFim ? fimPrevisto(reuniao) : null,
    // Para a UBS, nem o início e fim reais da Reunião inteira: a duração deixaria deduzir os outros Casos.
    inicioReal: comFim ? reuniao.inicioReal : null,
    fimReal: comFim ? reuniao.fimReal : null,
    local: reuniao.local,
    profissionalDeReferencia: profissionalDeReferencia(ctx, equipe),
    composicao: reuniao.composicao.map((contaId) => pessoa(ctx, contaId)),
    casos: reuniao.casos
      .filter(casosVisiveis)
      .sort((a, b) => a.horario.localeCompare(b.horario))
      .map((item) => casoDaReuniao(ctx, reuniao, item, leitor)),
    podeAcessarSala:
      !!leitor && reuniao.modalidade === 'REMOTO' && reuniao.estado === 'EM_ANDAMENTO' && ehDaEquipeDaReuniao(ctx, leitor, reuniao),
  }
}

/** A Equipe de matriciamento ativa do CAPS do Profissional de Referência. */
function equipeDoProfissionalDeReferencia(ctx: Contexto, conta: ContaDaEquipe) {
  if (conta.perfil !== 'PROFISSIONAL_REFERENCIA') return undefined
  return equipesDeMatriciamento.listar(ctx).find((equipe) => equipe.capsId === conta.capsId && equipe.ativa)
}

/**
 * O que a Conta vê de uma Reunião, ou `null` se ela não está envolvida (US 101, 103):
 * - o Profissional de Referência, as Reuniões da sua Equipe, com todos os Casos;
 * - o Matriciador, as Reuniões em que está na composição, com todos os Casos;
 * - o Profissional da UBS, as Reuniões com Casos da sua UBS, só com esses Casos e sem o fim previsto.
 */
function vistaPara(ctx: Contexto, conta: Conta, reuniao: Reuniao): ReuniaoParaLeitura | null {
  switch (conta.perfil) {
    case 'PROFISSIONAL_REFERENCIA':
      return equipeDoProfissionalDeReferencia(ctx, conta)?.id === reuniao.equipeId ? paraLeitura(ctx, reuniao, () => true, true, conta) : null
    case 'MATRICIADOR':
      return reuniao.composicao.includes(conta.id) ? paraLeitura(ctx, reuniao, () => true, true, conta) : null
    case 'PROFISSIONAL_UBS': {
      const daUbs = (item: CasoNaReuniao) => casos.obter(ctx, item.casoId)?.ubsId === conta.ubsId
      return reuniao.casos.some(daUbs) ? paraLeitura(ctx, reuniao, daUbs, false, conta) : null
    }
    default:
      return null
  }
}

const PERFIS_DA_AGENDA = ['PROFISSIONAL_UBS', 'PROFISSIONAL_REFERENCIA', 'MATRICIADOR'] as const

function criar(ctx: Contexto) {
  const leituraCompleta = (reuniao: Reuniao) => paraLeitura(ctx, reuniao, () => true, true)
  const andamento = operacoesDoAndamento(ctx, leituraCompleta)
  return {
    /** Andamento presencial (US 104–106, 122, 124, 126): pauta, iniciar, abrir, encerrar Caso, não discutido e encerrar Reunião. */
    ...andamento,
    /** Alteração de Reunião agendada (US 96–100): reagendar, horário de Caso, composição, retirar e cancelar (`alteracao.ts`). */
    ...operacoesDeAlteracao(ctx, leituraCompleta),
    /** Ata da Reunião (US 23, 125, 127, 129): leitura e rascunho da Ata (`ata.ts`). */
    ...operacoesDaAta(ctx, leituraCompleta),
    /** Sala simulada com privacidade por Caso (US 107–111, 123; ADR 0009; `sala.ts`). */
    ...operacoesDaSala(ctx, leituraCompleta, andamento.andamentoDaReuniao),

    /** US 87–89: hoje, a duração sugerida e os Matriciadores ativos da Equipe para a composição. */
    opcoesDoAgendamento(sessao: Sessao, casoId: string): Resultado<OpcoesDoAgendamento> {
      const autorizacao = autorizar(ctx, sessao, perfisDaAcao('AGENDAR'))
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados as ContaDaEquipe
      const acesso = casoVisivel(ctx, conta, casoId)
      if (!acesso.ok) return acesso
      const equipe = equipeDoProfissionalDeReferencia(ctx, conta)
      if (!equipe) return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: o seu CAPS não tem Equipe de matriciamento ativa.')
      return sucesso({
        hoje: hoje(ctx),
        duracaoPadraoEmMinutos: DURACAO_PADRAO_EM_MINUTOS,
        matriciadores: contas
          .listar(ctx)
          .filter((c) => c.perfil === 'MATRICIADOR' && c.ativa && c.equipeId === equipe.id)
          .map((c) => pessoa(ctx, c.id)),
      })
    },

    /**
     * US 101: as Reuniões em que a Conta está envolvida, da mais próxima à mais distante. As
     * canceladas ficam de fora. Para a UBS, cada Reunião mostra só os Casos da UBS (US 103).
     */
    agenda(sessao: Sessao): Resultado<ReuniaoParaLeitura[]> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_DA_AGENDA)
      if (!autorizacao.ok) return autorizacao
      return sucesso(
        reunioes
          .listar(ctx)
          .filter((reuniao) => reuniao.estado !== 'CANCELADA')
          .sort((a, b) => `${a.data} ${a.inicio}`.localeCompare(`${b.data} ${b.inicio}`))
          .map((reuniao) => vistaPara(ctx, autorizacao.dados, reuniao))
          .filter((vista) => vista !== null),
      )
    },

    /**
     * US 69, 102: "Detalhes do agendamento de matriciamento" de um Caso: a Reunião AGENDADA ou
     * EM_ANDAMENTO em que ele está, só com ele (nunca os outros Casos da Reunião), ou `null`.
     */
    agendamentoDoCaso(sessao: Sessao, casoId: string): Resultado<ReuniaoParaLeitura | null> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_DA_AGENDA)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const acesso = casoVisivel(ctx, conta, casoId)
      if (!acesso.ok) return acesso
      const reuniao = reunioes
        .listar(ctx)
        .find((r) => EM_CURSO.includes(r.estado) && r.casos.some((item) => item.casoId === casoId && SITUACOES_AGENDADAS.includes(item.situacao)))
      if (!reuniao) return sucesso(null)
      return sucesso(paraLeitura(ctx, reuniao, (item) => item.casoId === casoId, conta.perfil !== 'PROFISSIONAL_UBS', conta))
    },

    /**
     * US 83–89, 93–95: o Profissional de Referência agenda uma nova Reunião da sua Equipe com um
     * Caso em análise. A Reunião nasce AGENDADA, com o Caso AGUARDANDO, e o Caso passa a
     * REUNIAO_AGENDADA ("Em agendamento" na Gestão; "Reunião agendada" para a UBS).
     */
    agendarNovaReuniao(sessao: Sessao, entrada: NovaReuniao): Resultado<ReuniaoAgendada> {
      const autorizacao = autorizar(ctx, sessao, perfisDaAcao('AGENDAR'))
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados as ContaDaEquipe
      const acesso = casoVisivel(ctx, conta, entrada.casoId)
      if (!acesso.ok) return acesso
      const equipe = equipeDoProfissionalDeReferencia(ctx, conta)
      if (!equipe) return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: o seu CAPS não tem Equipe de matriciamento ativa.')
      const agendado = aplicar(ctx, acesso.dados, 'AGENDAR', conta.id)
      if (!agendado.ok) return agendado
      const campos = { ...errosDaReuniao(ctx, equipe.id, entrada), ...errosDoCasoNaReuniao(entrada, entrada.caso) }
      if (Object.keys(campos).length > 0) return falha(CODIGOS.CAMPOS_INVALIDOS, mensagemDosCampos(campos), campos)

      const presencial = entrada.modalidade === 'PRESENCIAL'
      const criada = criarReuniao(
        ctx,
        {
          equipeId: equipe.id,
          modalidade: entrada.modalidade as Modalidade,
          data: entrada.data,
          inicio: entrada.inicio,
          local: presencial ? entrada.local.trim() : null,
          composicao: [...new Set(entrada.composicao)],
        },
        {
          casoId: entrada.casoId,
          horario: entrada.caso.horario,
          duracaoEmMinutos: entrada.caso.duracaoEmMinutos,
          participantes: { ...entrada.caso.participantes, outros: entrada.caso.participantes.outros?.trim() ?? null },
          objetivos: entrada.caso.objetivos.trim(),
        },
        conta.id,
      )
      if (!criada.ok) return criada
      reunioes.gravar(ctx, criada.dados)
      casos.gravar(ctx, agendado.dados)
      notificarNovaReuniaoAgendada(ctx, criada.dados, agendado.dados)
      return sucesso({ ...paraLeitura(ctx, criada.dados, () => true, true), avisos: avisosDeConflito(ctx, criada.dados, entrada.casoId) })
    },

    /**
     * US 83: as Reuniões AGENDADAS da Equipe do Profissional de Referência, de hoje em diante, em
     * que o Caso pode ser incluído, com os Casos e os horários já marcados.
     */
    reunioesParaIncluir(sessao: Sessao, casoId: string): Resultado<ReuniaoParaLeitura[]> {
      const autorizacao = autorizar(ctx, sessao, perfisDaAcaoNaReuniao('INCLUIR_CASO'))
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados as ContaDaEquipe
      const acesso = casoVisivel(ctx, conta, casoId)
      if (!acesso.ok) return acesso
      const equipe = equipeDoProfissionalDeReferencia(ctx, conta)
      if (!equipe) return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: o seu CAPS não tem Equipe de matriciamento ativa.')
      return sucesso(
        reunioes
          .listar(ctx)
          .filter((r) => r.equipeId === equipe.id && r.estado === 'AGENDADA' && r.data >= hoje(ctx))
          .sort((a, b) => `${a.data} ${a.inicio}`.localeCompare(`${b.data} ${b.inicio}`))
          .map((r) => paraLeitura(ctx, r, () => true, true)),
      )
    },

    /**
     * US 83, 89–94: o Profissional de Referência inclui um Caso em análise numa Reunião AGENDADA da
     * sua Equipe, informando só o horário, a duração, os participantes e os objetivos. O Caso entra
     * AGUARDANDO e passa a REUNIAO_AGENDADA. Recusa horário sobreposto ao de outro Caso da Reunião;
     * conflitos com outras Reuniões voltam como `avisos`, sem recusar.
     */
    incluirCasoNaReuniao(sessao: Sessao, entrada: InclusaoDeCaso): Resultado<ReuniaoAgendada> {
      const autorizacao = autorizar(ctx, sessao, perfisDaAcaoNaReuniao('INCLUIR_CASO'))
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados as ContaDaEquipe
      const acesso = casoVisivel(ctx, conta, entrada.casoId)
      if (!acesso.ok) return acesso
      const equipe = equipeDoProfissionalDeReferencia(ctx, conta)
      if (!equipe) return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: o seu CAPS não tem Equipe de matriciamento ativa.')
      const reuniao = reunioes.obter(ctx, entrada.reuniaoId)
      if (!reuniao) return falha(CODIGOS.NAO_ENCONTRADO, 'Reunião não encontrada.')
      if (reuniao.equipeId !== equipe.id) {
        return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: o Caso só pode ser incluído numa Reunião da sua Equipe.')
      }
      const agendado = aplicar(ctx, acesso.dados, 'AGENDAR', conta.id)
      if (!agendado.ok) return agendado
      const doCaso = {
        casoId: entrada.casoId,
        horario: entrada.caso.horario,
        duracaoEmMinutos: entrada.caso.duracaoEmMinutos,
        participantes: { ...entrada.caso.participantes, outros: entrada.caso.participantes.outros?.trim() ?? null },
        objetivos: entrada.caso.objetivos.trim(),
      }
      const incluida = incluirNaReuniao(ctx, reuniao, doCaso, conta.id)
      if (!incluida.ok) return incluida
      const campos = errosDoCasoNaReuniaoAgendada(ctx, reuniao, { ...entrada.caso, casoId: entrada.casoId })
      if (Object.keys(campos).length > 0) return falha(CODIGOS.CAMPOS_INVALIDOS, mensagemDosCampos(campos), campos)

      reunioes.gravar(ctx, incluida.dados)
      casos.gravar(ctx, agendado.dados)
      notificarCasoIncluidoNaReuniao(ctx, incluida.dados, agendado.dados)
      return sucesso({ ...paraLeitura(ctx, incluida.dados, () => true, true), avisos: avisosDeConflito(ctx, incluida.dados, entrada.casoId) })
    },
  }
}

export const area = definirArea('reuniao', criar)

declare module '../nucleo/areas' {
  interface Areas {
    reuniao: ReturnType<typeof criar>
  }
}
