/**
 * Sala simulada do telematriciamento com privacidade por Caso (spec #1, US 107–111, 123; ADR 0009):
 * - uma sala por Reunião remota (`REMOTO`), disponível enquanto a Reunião está EM_ANDAMENTO;
 * - a Equipe da Reunião (Profissional de Referência e Matriciadores da composição) permanece na sala
 *   do início ao fim da Reunião;
 * - os participantes com Conta de um Caso (Profissionais da UBS da eSF do Caso quando "Equipe da
 *   UBS" está marcada) só entram enquanto o seu Caso está EM_DISCUSSAO: antes veem espera sem nenhum
 *   dado dos outros Casos; ao encerrar, veem "A chamada foi encerrada" e saem;
 * - quem não participa da Reunião nem de um Caso dela recebe `SEM_PERMISSAO`.
 */
import type { AnexoListado } from '../anexo/area'
import { anexos } from '../anexo/repositorio'
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { casoParaLeitura, type CasoParaLeitura } from '../caso/leitura'
import { casos, type ClassificacaoDaEquipe, type ClassificacaoDeRisco } from '../caso/repositorio'
import { contas, type Conta } from '../contas/repositorio'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { agora, type Contexto } from '../nucleo/contexto'
import { unidades } from '../organizacao/repositorio'
import { registros } from '../registro/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import type { AndamentoDaReuniao, Disponibilidade } from './andamento'
import type { ReuniaoParaLeitura } from './area'
import { somarMinutos } from './horarios'
import { ROTULO_DA_SITUACAO, ROTULO_DO_ESTADO_DA_REUNIAO, type EstadoDaReuniao, type SituacaoDoCaso } from './maquina-de-estados'
import { contasDaUbsNoCaso, ehDaEquipeDaReuniao } from './participantes'
import { reunioes, type CasoNaReuniao, type Reuniao } from './repositorio'

export const CODIGOS_DA_SALA = {
  /** Reunião presencial não tem sala virtual de telematriciamento (ADR 0009). */
  REUNIAO_NAO_REMOTA: 'REUNIAO_NAO_REMOTA',
} as const

/** Um participante com Conta presente na sala (US 109): nome, Unidade e iniciais para o avatar. */
export interface ParticipanteNaSala {
  contaId: string
  nome: string
  /** Iniciais para o avatar, ex.: "CG" (Carlos Gomes). */
  iniciais: string
  categoriaProfissional: string
  /** Nome da Unidade de Saúde (CAPS ou UBS). */
  unidade: string
  papel: 'EQUIPE' | 'UBS'
}

/** Dados do Caso em discussão para o painel "Informações" e cabeçalho da sala (US 110). */
export interface InformacoesDoCasoNaSala {
  casoId: string
  protocolo: string | null
  usuarioSus: string
  iniciaisDoUsuario: string | null
  ubs: string
  esf: string | null
  tema: string | null
  classificacaoDeRisco: ClassificacaoDeRisco | null
  classificacaoDaEquipe: ClassificacaoDaEquipe | null
  horario: string
  fim: string
  duracaoEmMinutos: number
  inicioReal: string | null
  /** Texto original dos objetivos do agendamento. */
  objetivos: string
  /** Pauta (objetivos) dividida em itens para marcar durante a discussão (US 110). */
  itensDaPauta: string[]
  /** Outros participantes sem Conta marcados no agendamento. */
  outrosParticipantes: { usuario: boolean; familia: boolean; outros: string | null }
  /** Resumo da Solicitação (sem `usuarioSusId`, para não expor o id do Usuário do SUS). */
  resumoDaSolicitacao: CasoParaLeitura
  /** Metadados dos Anexos da Solicitação do Caso (para `ListaDeAnexos`). */
  anexos: AnexoListado[]
}

/** Resumo mínimo do Caso do participante da UBS quando aguarda ou já foi encerrado (privacidade). */
export interface CasoDoParticipanteNaSala {
  casoId: string
  protocolo: string | null
  usuarioSus: string
  horario: string
  fim: string
  duracaoEmMinutos: number
  situacao: SituacaoDoCaso
  rotuloDaSituacao: string
  fimReal: string | null
  /** Quando encerrado, indica se o Registro marcou construção de PTS (`'SIM' | 'NAO' | null`). */
  construirPts: 'SIM' | 'NAO' | null
}

/** Estado da sala do telematriciamento para quem a acessa (US 107–111, 123; ADR 0009). */
export type SalaDoTelematriciamento =
  | {
      acesso: 'NA_SALA'
      papel: 'EQUIPE' | 'UBS'
      reuniaoId: string
      equipe: { id: string; nome: string }
      data: string
      estadoDaReuniao: EstadoDaReuniao
      rotuloDoEstado: string
      /** Instante ISO de início do cronômetro: início da Reunião (Equipe) ou início da discussão do Caso (UBS). */
      inicioDoCronometro: string
      /** Instante ISO do relógio do serviço, para sincronizar o cronômetro. */
      agora: string
      /** Presentes na sala: Equipe da Reunião + participantes com Conta do Caso em discussão (quando houver). */
      participantes: ParticipanteNaSala[]
      /** Caso atualmente em discussão (`null` só para a Equipe entre um Caso e outro). */
      casoEmDiscussao: InformacoesDoCasoNaSala | null
      /** Pauta da Reunião para condução dentro da sala: preenchida SOMENTE para a Equipe (`null` para a UBS). */
      andamento: AndamentoDaReuniao | null
    }
  | {
      acesso: 'AGUARDANDO'
      papel: 'EQUIPE' | 'UBS'
      reuniaoId: string
      equipe: { id: string; nome: string }
      data: string
      /** Para a Equipe, o horário de início da Reunião; para a UBS, o horário previsto do seu Caso (nunca o da Reunião). */
      horarioPrevisto: string
      estadoDaReuniao: EstadoDaReuniao
      rotuloDoEstado: string
      mensagem: string
      /** Para a Equipe, se já pode iniciar a Reunião; `null` para a UBS. */
      iniciar: Disponibilidade | null
      /** Para a UBS, somente o seu Caso aguardando; `null` para a Equipe. */
      caso: CasoDoParticipanteNaSala | null
    }
  | {
      acesso: 'ENCERRADA'
      papel: 'EQUIPE' | 'UBS'
      reuniaoId: string
      equipe: { id: string; nome: string }
      data: string
      estadoDaReuniao: EstadoDaReuniao
      rotuloDoEstado: string
      titulo: string
      mensagem: string
      fimReal: string | null
      /** Para a UBS, somente o seu Caso encerrado ou não discutido; `null` para a Equipe. */
      caso: CasoDoParticipanteNaSala | null
    }

const PERFIS_DA_SALA = ['PROFISSIONAL_UBS', 'PROFISSIONAL_REFERENCIA', 'MATRICIADOR'] as const
const PARTICULAS = ['da', 'de', 'do', 'das', 'dos', 'e']

/** "Carlos Gomes" → "CG"; "Ana Paula Lima" → "AL". */
function iniciaisDoAvatar(nome: string): string {
  const partes = nome
    .trim()
    .split(/\s+/)
    .filter((parte) => parte && !PARTICULAS.includes(parte.toLowerCase()))
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0][0].toUpperCase()
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase()
}

function dividirObjetivos(objetivos: string): string[] {
  return objetivos
    .split(/[\n;]+/)
    .map((parte) => parte.trim())
    .filter(Boolean)
}

function iniciaisEIdade(usuario: { iniciais: string; idade: number } | null): string {
  return usuario ? `${usuario.iniciais} (${usuario.idade} ${usuario.idade === 1 ? 'ano' : 'anos'})` : '—'
}

function nomeDaEquipe(ctx: Contexto, reuniao: Reuniao): { id: string; nome: string } {
  const equipe = equipesDeMatriciamento.obter(ctx, reuniao.equipeId)
  const caps = equipe && unidades.obter(ctx, equipe.capsId)
  return { id: reuniao.equipeId, nome: caps?.nome ?? '' }
}

function participantesDaEquipeNaSala(leitura: ReuniaoParaLeitura): ParticipanteNaSala[] {
  const pessoas = [leitura.profissionalDeReferencia, ...leitura.composicao].filter(
    (pessoa): pessoa is NonNullable<typeof pessoa> => pessoa !== null,
  )
  return pessoas.map((pessoa) => ({
    contaId: pessoa.contaId,
    nome: pessoa.nome,
    iniciais: iniciaisDoAvatar(pessoa.nome),
    categoriaProfissional: pessoa.categoriaProfissional,
    unidade: leitura.equipe.nome,
    papel: 'EQUIPE',
  }))
}

function participantesDaUbsNaSala(ctx: Contexto, item: CasoNaReuniao): ParticipanteNaSala[] {
  const caso = casos.obter(ctx, item.casoId)
  const ubsNome = (caso && unidades.obter(ctx, caso.ubsId)?.nome) ?? ''
  return contasDaUbsNoCaso(ctx, item).map((conta) => ({
    contaId: conta.id,
    nome: conta.nome,
    iniciais: iniciaisDoAvatar(conta.nome),
    categoriaProfissional: conta.categoriaProfissional,
    unidade: ubsNome,
    papel: 'UBS',
  }))
}

function anexosDoCasoParaSala(ctx: Contexto, casoId: string): AnexoListado[] {
  return anexos
    .listar(ctx)
    .filter((anexo) => anexo.casoId === casoId)
    .sort((a, b) => a.enviadoEm.localeCompare(b.enviadoEm))
    .map((anexo) => ({ ...anexo, enviadoPor: contas.obter(ctx, anexo.enviadoPor)?.nome ?? 'Conta removida' }))
}

function informacoesDoCaso(ctx: Contexto, item: CasoNaReuniao): InformacoesDoCasoNaSala | null {
  const caso = casos.obter(ctx, item.casoId)
  if (!caso) return null
  const leitura = casoParaLeitura(ctx, caso)
  const resumoDaSolicitacao: CasoParaLeitura = {
    ...leitura,
    solicitacao: { ...leitura.solicitacao, identificacao: { ...leitura.solicitacao.identificacao, usuarioSusId: null } },
  }
  const tema = leitura.solicitacao.avaliacao.sintese.trim() || leitura.solicitacao.identificacao.motivo.trim() || null
  return {
    casoId: item.casoId,
    protocolo: leitura.protocolo,
    usuarioSus: iniciaisEIdade(leitura.usuarioSus),
    iniciaisDoUsuario: leitura.usuarioSus?.iniciais ?? null,
    ubs: leitura.ubs.nome,
    esf: leitura.esf?.nome ?? null,
    tema,
    classificacaoDeRisco: leitura.classificacaoDeRisco,
    classificacaoDaEquipe: caso.classificacaoDaEquipe ?? null,
    horario: item.horario,
    fim: somarMinutos(item.horario, item.duracaoEmMinutos),
    duracaoEmMinutos: item.duracaoEmMinutos,
    inicioReal: item.inicioReal,
    objetivos: item.objetivos,
    itensDaPauta: dividirObjetivos(item.objetivos),
    outrosParticipantes: {
      usuario: item.participantes.usuario,
      familia: item.participantes.familia,
      outros: item.participantes.outros,
    },
    resumoDaSolicitacao,
    anexos: anexosDoCasoParaSala(ctx, item.casoId),
  }
}

function casoDoParticipante(ctx: Contexto, item: CasoNaReuniao): CasoDoParticipanteNaSala {
  const caso = casos.obter(ctx, item.casoId)
  const leitura = caso ? casoParaLeitura(ctx, caso) : null
  const registro = item.situacao === 'ENCERRADO' ? registros.obter(ctx, item.casoId) : undefined
  return {
    casoId: item.casoId,
    protocolo: leitura?.protocolo ?? null,
    usuarioSus: iniciaisEIdade(leitura?.usuarioSus ?? null),
    horario: item.horario,
    fim: somarMinutos(item.horario, item.duracaoEmMinutos),
    duracaoEmMinutos: item.duracaoEmMinutos,
    situacao: item.situacao,
    rotuloDaSituacao: ROTULO_DA_SITUACAO[item.situacao],
    fimReal: item.fimReal,
    construirPts: registro?.encerramento.construirPts ?? null,
  }
}

/** Seleciona o Caso relevante para um participante da UBS nesta Reunião (prioridade: `casoId` pedido, senão EM_DISCUSSAO > AGUARDANDO > ENCERRADO > NAO_DISCUTIDO). */
function escolherCasoDaUbs(itens: CasoNaReuniao[], casoId?: string): CasoNaReuniao | null {
  if (casoId) return itens.find((item) => item.casoId === casoId) ?? null
  const ordem: SituacaoDoCaso[] = ['EM_DISCUSSAO', 'AGUARDANDO', 'ENCERRADO', 'NAO_DISCUTIDO']
  for (const situacao of ordem) {
    const encontrado = itens.find((item) => item.situacao === situacao)
    if (encontrado) return encontrado
  }
  return null
}

export function operacoesDaSala(
  ctx: Contexto,
  paraLeituraCompleta: (reuniao: Reuniao) => ReuniaoParaLeitura,
  obterAndamento: (sessao: Sessao, reuniaoId: string) => Resultado<AndamentoDaReuniao>,
) {
  function salaDaEquipe(sessao: Sessao, reuniao: Reuniao): Resultado<SalaDoTelematriciamento> {
    const equipe = nomeDaEquipe(ctx, reuniao)
    const rotuloDoEstado = ROTULO_DO_ESTADO_DA_REUNIAO[reuniao.estado]

    if (reuniao.estado === 'AGENDADA') {
      const andamento = obterAndamento(sessao, reuniao.id)
      return sucesso({
        acesso: 'AGUARDANDO',
        papel: 'EQUIPE',
        reuniaoId: reuniao.id,
        equipe,
        data: reuniao.data,
        horarioPrevisto: reuniao.inicio,
        estadoDaReuniao: reuniao.estado,
        rotuloDoEstado,
        mensagem: 'A Reunião ainda não foi iniciada. Inicie a Reunião para entrar na sala do telematriciamento.',
        iniciar: andamento.ok ? andamento.dados.iniciar : null,
        caso: null,
      })
    }

    if (reuniao.estado === 'REALIZADA' || reuniao.estado === 'CANCELADA') {
      return sucesso({
        acesso: 'ENCERRADA',
        papel: 'EQUIPE',
        reuniaoId: reuniao.id,
        equipe,
        data: reuniao.data,
        estadoDaReuniao: reuniao.estado,
        rotuloDoEstado,
        titulo: reuniao.estado === 'REALIZADA' ? 'A Reunião foi encerrada' : 'A chamada foi encerrada',
        mensagem:
          reuniao.estado === 'REALIZADA'
            ? 'Esta Reunião de matriciamento já foi encerrada. A Ata da Reunião está disponível só para leitura.'
            : 'Esta Reunião de matriciamento foi cancelada.',
        fimReal: reuniao.fimReal,
        caso: null,
      })
    }

    const leitura = paraLeituraCompleta(reuniao)
    const andamento = obterAndamento(sessao, reuniao.id)
    const itemEmDiscussao = reuniao.casos.find((item) => item.situacao === 'EM_DISCUSSAO') ?? null
    const presentes = [
      ...participantesDaEquipeNaSala(leitura),
      ...(itemEmDiscussao ? participantesDaUbsNaSala(ctx, itemEmDiscussao) : []),
    ]

    return sucesso({
      acesso: 'NA_SALA',
      papel: 'EQUIPE',
      reuniaoId: reuniao.id,
      equipe,
      data: reuniao.data,
      estadoDaReuniao: reuniao.estado,
      rotuloDoEstado,
      inicioDoCronometro: reuniao.inicioReal ?? agora(ctx),
      agora: agora(ctx),
      participantes: presentes,
      casoEmDiscussao: itemEmDiscussao ? informacoesDoCaso(ctx, itemEmDiscussao) : null,
      andamento: andamento.ok ? andamento.dados : null,
    })
  }

  function salaDaUbs(conta: Conta, reuniao: Reuniao, casoId?: string): Resultado<SalaDoTelematriciamento> {
    const meusCasos = reuniao.casos.filter((item) => contasDaUbsNoCaso(ctx, item).some((p) => p.id === conta.id))
    const item = escolherCasoDaUbs(meusCasos, casoId)
    if (!item) {
      return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: você não participa deste Caso na Reunião de matriciamento.')
    }

    const equipe = nomeDaEquipe(ctx, reuniao)
    const rotuloDoEstado = ROTULO_DO_ESTADO_DA_REUNIAO[reuniao.estado]

    if (reuniao.estado === 'CANCELADA') {
      return sucesso({
        acesso: 'ENCERRADA',
        papel: 'UBS',
        reuniaoId: reuniao.id,
        equipe,
        data: reuniao.data,
        estadoDaReuniao: reuniao.estado,
        rotuloDoEstado,
        titulo: 'A chamada foi encerrada',
        mensagem: 'Esta Reunião de matriciamento foi cancelada.',
        fimReal: reuniao.fimReal,
        caso: casoDoParticipante(ctx, item),
      })
    }

    if (reuniao.estado === 'EM_ANDAMENTO' && item.situacao === 'EM_DISCUSSAO') {
      const leitura = paraLeituraCompleta(reuniao)
      const presentes = [...participantesDaEquipeNaSala(leitura), ...participantesDaUbsNaSala(ctx, item)]
      return sucesso({
        acesso: 'NA_SALA',
        papel: 'UBS',
        reuniaoId: reuniao.id,
        equipe,
        data: reuniao.data,
        estadoDaReuniao: reuniao.estado,
        rotuloDoEstado,
        inicioDoCronometro: item.inicioReal ?? agora(ctx),
        agora: agora(ctx),
        participantes: presentes,
        casoEmDiscussao: informacoesDoCaso(ctx, item),
        andamento: null,
      })
    }

    if (item.situacao === 'AGUARDANDO' && (reuniao.estado === 'AGENDADA' || reuniao.estado === 'EM_ANDAMENTO')) {
      return sucesso({
        acesso: 'AGUARDANDO',
        papel: 'UBS',
        reuniaoId: reuniao.id,
        equipe,
        data: reuniao.data,
        horarioPrevisto: item.horario,
        estadoDaReuniao: reuniao.estado,
        rotuloDoEstado,
        mensagem:
          reuniao.estado === 'AGENDADA'
            ? 'A Reunião de matriciamento ainda não foi iniciada. A Equipe de matriciamento ainda vai abrir a discussão do seu Caso no momento previsto.'
            : 'A Equipe de matriciamento ainda vai abrir a discussão do seu Caso. Você entrará na sala assim que ela for aberta.',
        iniciar: null,
        caso: casoDoParticipante(ctx, item),
      })
    }

    // ENCERRADO, NAO_DISCUTIDO ou Reunião REALIZADA (US 123; pág. 29).
    const encerrado = item.situacao === 'ENCERRADO'
    return sucesso({
      acesso: 'ENCERRADA',
      papel: 'UBS',
      reuniaoId: reuniao.id,
      equipe,
      data: reuniao.data,
      estadoDaReuniao: reuniao.estado,
      rotuloDoEstado,
      titulo: 'A chamada foi encerrada',
      mensagem: encerrado
        ? 'O registro do encontro e os encaminhamentos foram salvos com sucesso. A discussão do seu Caso foi encerrada pela Equipe de matriciamento.'
        : 'O seu Caso foi marcado como não discutido nesta Reunião e voltou para Em análise.',
      // Só o fim do Caso da UBS: o fim da Reunião inteira deixaria deduzir os outros Casos.
      fimReal: item.fimReal,
      caso: casoDoParticipante(ctx, item),
    })
  }

  return {
    /**
     * US 107–111, 123 (ADR 0009): devolve o estado da sala do telematriciamento para a Conta.
     * - Equipe da Reunião: entra enquanto EM_ANDAMENTO e permanece do início ao fim;
     * - Profissional da UBS participante do Caso: só entra enquanto o seu Caso está EM_DISCUSSAO;
     *   antes vê espera sem dados de outros Casos; ao encerrar vê "A chamada foi encerrada";
     * - Reunião presencial recusa com `REUNIAO_NAO_REMOTA`; quem não participa recebe `SEM_PERMISSAO`.
     */
    salaDaReuniao(sessao: Sessao, reuniaoId: string, casoId?: string): Resultado<SalaDoTelematriciamento> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_DA_SALA)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const reuniao = reunioes.obter(ctx, reuniaoId)
      if (!reuniao) return falha(CODIGOS.NAO_ENCONTRADO, 'Reunião de matriciamento não encontrada.')

      const daEquipe = ehDaEquipeDaReuniao(ctx, conta, reuniao)
      const daUbsParticipante =
        !daEquipe &&
        conta.perfil === 'PROFISSIONAL_UBS' &&
        reuniao.casos.some((item) => contasDaUbsNoCaso(ctx, item).some((p) => p.id === conta.id))

      if (!daEquipe && !daUbsParticipante) {
        return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: você não participa desta Reunião de matriciamento.')
      }

      if (reuniao.modalidade !== 'REMOTO') {
        return falha(CODIGOS_DA_SALA.REUNIAO_NAO_REMOTA, 'Esta Reunião é presencial e não possui sala virtual de telematriciamento.')
      }

      return daEquipe ? salaDaEquipe(sessao, reuniao) : salaDaUbs(conta, reuniao, casoId)
    },
  }
}
