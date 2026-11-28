/**
 * Andamento da Reunião de matriciamento (spec #1, "Máquina de estados da Reunião"; US 104–106, 122,
 * 128): a pauta, "Iniciar reunião", abrir a discussão de um Caso e encerrar o Caso. É o mesmo fluxo
 * na Reunião presencial (pela tela da Reunião) e na remota (pela sala).
 *
 * A Reunião muda só por `aplicar.ts` e o Caso, só por `caso/aplicar.ts`. Só a Equipe da Reunião (o
 * Profissional de Referência da Equipe ou um Matriciador da composição) conduz o andamento.
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { aplicar } from '../caso/aplicar'
import { casos } from '../caso/repositorio'
import type { Conta } from '../contas/repositorio'
import type { Contexto } from '../nucleo/contexto'
import { dataParaExibir, hoje } from '../nucleo/datas'
import { CODIGOS_DO_REGISTRO, pendenciasParaEncerrar } from '../registro/secoes'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { notificarCasoNaoDiscutido } from '../notificacoes/emitir'
import { aplicarNaReuniao, aplicarNaSituacao } from './aplicar'
import type { ReuniaoParaLeitura } from './area'
import { CODIGOS_DA_ATA, motivoDeCasosPendentes, pendenciasDaAtaGravada } from './ata'
import { CODIGOS_DA_REUNIAO, perfisDaAcaoNaReuniao, transicionarReuniao, transicionarSituacao } from './maquina-de-estados'
import { ehDaEquipeDaReuniao } from './participantes'
import { reunioes, type Reuniao } from './repositorio'

/** Se a Conta pode fazer a ação agora, ou por que não (o botão aparece com a explicação). */
export type Disponibilidade = { disponivel: true } | { disponivel: false; motivo: string }

/** A Reunião como a Equipe a conduz: a pauta e o que dá para fazer agora. */
export interface AndamentoDaReuniao {
  reuniao: ReuniaoParaLeitura
  iniciar: Disponibilidade
  /** "Encerrar reunião": disponível quando nenhum Caso aguarda/está em discussão e a Ata está preenchida. */
  encerrar: Disponibilidade
  /** O Caso EM_DISCUSSAO, se houver (no máximo um). */
  casoEmDiscussao: string | null
  /** Por Caso da pauta, as ações disponíveis agora (abrir discussão e marcar como não discutido). */
  acoesDosCasos: Record<string, { abrir: Disponibilidade; marcarNaoDiscutido: Disponibilidade }>
}

export interface CasoDaPauta {
  reuniaoId: string
  casoId: string
}

const PERFIS_DA_EQUIPE = perfisDaAcaoNaReuniao('INICIAR')

function emDiscussao(reuniao: Reuniao): string | null {
  return reuniao.casos.find((item) => item.situacao === 'EM_DISCUSSAO')?.casoId ?? null
}

/** "Iniciar reunião" vale a partir do dia agendado (US 104). */
function antesDoDia(ctx: Contexto, reuniao: Reuniao) {
  return hoje(ctx) < reuniao.data
    ? falha(
        CODIGOS_DA_REUNIAO.ANTES_DO_DIA_AGENDADO,
        `A Reunião só pode ser iniciada a partir do dia agendado (${dataParaExibir(reuniao.data)}).`,
      )
    : null
}

/** Um Caso por vez (US 106). */
function outroEmDiscussao(reuniao: Reuniao, casoId: string) {
  const outro = emDiscussao(reuniao)
  return outro && outro !== casoId
    ? falha(CODIGOS_DA_REUNIAO.OUTRO_CASO_EM_DISCUSSAO, 'Encerre o Caso em discussão antes de abrir outro: um Caso por vez.')
    : null
}

const comoDisponibilidade = (resultado: Resultado<unknown> | null): Disponibilidade =>
  !resultado || resultado.ok ? { disponivel: true } : { disponivel: false, motivo: resultado.erro.mensagem }

export function operacoesDoAndamento(ctx: Contexto, paraLeitura: (reuniao: Reuniao) => ReuniaoParaLeitura) {
  /** A Reunião, se a Conta é da Equipe da Reunião; senão `NAO_ENCONTRADO` ou `SEM_PERMISSAO`. */
  function daEquipe(sessao: Sessao, reuniaoId: string): Resultado<{ conta: Conta; reuniao: Reuniao }> {
    const autorizacao = autorizar(ctx, sessao, PERFIS_DA_EQUIPE)
    if (!autorizacao.ok) return autorizacao
    const conta = autorizacao.dados
    const reuniao = reunioes.obter(ctx, reuniaoId)
    if (!reuniao) return falha(CODIGOS.NAO_ENCONTRADO, 'Reunião de matriciamento não encontrada.')
    if (!ehDaEquipeDaReuniao(ctx, conta, reuniao)) {
      return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: só a Equipe da Reunião (Profissional de Referência e composição) conduz a Reunião.')
    }
    return sucesso({ conta, reuniao })
  }

  function disponibilidadeDoEncerramento(reuniao: Reuniao): Disponibilidade {
    const transicao = transicionarReuniao(reuniao.estado, 'ENCERRAR')
    if (!transicao.ok) return { disponivel: false, motivo: transicao.erro.mensagem }
    const pendentes = motivoDeCasosPendentes(reuniao)
    if (pendentes) return { disponivel: false, motivo: pendentes }
    const pendencias = pendenciasDaAtaGravada(ctx, reuniao.id)
    const motivos = Object.values(pendencias)
    if (motivos.length > 0) {
      return { disponivel: false, motivo: `Para encerrar a Reunião, complete a Ata: ${motivos.join(' ')}` }
    }
    return { disponivel: true }
  }

  function andamento(reuniao: Reuniao): AndamentoDaReuniao {
    const iniciar = transicionarReuniao(reuniao.estado, 'INICIAR')
    const abrir = transicionarReuniao(reuniao.estado, 'ABRIR_CASO')
    const naoDiscutido = transicionarReuniao(reuniao.estado, 'MARCAR_NAO_DISCUTIDO')
    return {
      reuniao: paraLeitura(reuniao),
      iniciar: comoDisponibilidade(iniciar.ok ? antesDoDia(ctx, reuniao) : iniciar),
      encerrar: disponibilidadeDoEncerramento(reuniao),
      casoEmDiscussao: emDiscussao(reuniao),
      acoesDosCasos: Object.fromEntries(
        reuniao.casos.map((item) => {
          const situacaoAbrir = transicionarSituacao(item.situacao, 'ABRIR_CASO')
          const recusaAbrir = !abrir.ok ? abrir : !situacaoAbrir.ok ? situacaoAbrir : outroEmDiscussao(reuniao, item.casoId)
          const situacaoNaoDiscutido = transicionarSituacao(item.situacao, 'MARCAR_NAO_DISCUTIDO')
          const recusaNaoDiscutido = !naoDiscutido.ok ? naoDiscutido : situacaoNaoDiscutido
          return [
            item.casoId,
            { abrir: comoDisponibilidade(recusaAbrir), marcarNaoDiscutido: comoDisponibilidade(recusaNaoDiscutido) },
          ]
        }),
      ),
    }
  }

  return {
    /** US 105: a pauta da Reunião, com cada Caso, o horário previsto e a situação, e as ações disponíveis. */
    andamentoDaReuniao(sessao: Sessao, reuniaoId: string): Resultado<AndamentoDaReuniao> {
      const acesso = daEquipe(sessao, reuniaoId)
      if (!acesso.ok) return acesso
      return sucesso(andamento(acesso.dados.reuniao))
    },

    /** US 104: "Iniciar reunião", a partir do dia agendado; AGENDADA → EM_ANDAMENTO, com o início real. */
    iniciar(sessao: Sessao, reuniaoId: string): Resultado<AndamentoDaReuniao> {
      const acesso = daEquipe(sessao, reuniaoId)
      if (!acesso.ok) return acesso
      const { conta, reuniao } = acesso.dados
      const iniciada = aplicarNaReuniao(ctx, reuniao, 'INICIAR', conta.id)
      if (!iniciada.ok) return iniciada
      const recusa = antesDoDia(ctx, reuniao)
      if (recusa) return recusa
      reunioes.gravar(ctx, iniciada.dados)
      return sucesso(andamento(iniciada.dados))
    },

    /** US 106: abre a discussão de qualquer Caso que aguarda, um de cada vez, com o início real. */
    abrirDiscussao(sessao: Sessao, { reuniaoId, casoId }: CasoDaPauta): Resultado<AndamentoDaReuniao> {
      const acesso = daEquipe(sessao, reuniaoId)
      if (!acesso.ok) return acesso
      const { conta, reuniao } = acesso.dados
      const aberta = aplicarNaSituacao(ctx, reuniao, casoId, 'ABRIR_CASO', conta.id)
      if (!aberta.ok) return aberta
      const recusa = outroEmDiscussao(reuniao, casoId)
      if (recusa) return recusa
      reunioes.gravar(ctx, aberta.dados)
      return sucesso(andamento(aberta.dados))
    },

    /**
     * US 121, 122: encerra o Caso em discussão quando as seções obrigatórias do Registro do encontro
     * estão completas. A situação passa a ENCERRADO, com o fim real, e o Caso, a EM_ACOMPANHAMENTO;
     * o Registro fica só para leitura.
     */
    encerrarCaso(sessao: Sessao, { reuniaoId, casoId }: CasoDaPauta): Resultado<AndamentoDaReuniao> {
      const acesso = daEquipe(sessao, reuniaoId)
      if (!acesso.ok) return acesso
      const { conta, reuniao } = acesso.dados
      const encerrada = aplicarNaSituacao(ctx, reuniao, casoId, 'ENCERRAR_CASO', conta.id)
      if (!encerrada.ok) return encerrada
      const pendencias = pendenciasParaEncerrar(ctx, casoId)
      if (Object.keys(pendencias).length > 0) {
        return falha(
          CODIGOS_DO_REGISTRO.REGISTRO_INCOMPLETO,
          'Para encerrar o Caso, preencha as seções obrigatórias do Registro do encontro.',
          pendencias,
        )
      }
      const caso = casos.obter(ctx, casoId)
      if (!caso) return falha(CODIGOS.NAO_ENCONTRADO, 'Caso não encontrado.')
      const emAcompanhamento = aplicar(ctx, caso, 'ENCERRAR_NA_REUNIAO', conta.id)
      if (!emAcompanhamento.ok) return emAcompanhamento
      reunioes.gravar(ctx, encerrada.dados)
      casos.gravar(ctx, emAcompanhamento.dados)
      return sucesso(andamento(encerrada.dados))
    },

    /**
     * US 124, 128: marca como "não discutido" um Caso ainda AGUARDANDO em uma Reunião EM_ANDAMENTO.
     * A situação na Reunião passa a NAO_DISCUTIDO e o Caso volta a EM_ANALISE, podendo ser agendado
     * em outra Reunião.
     */
    marcarNaoDiscutido(sessao: Sessao, { reuniaoId, casoId }: CasoDaPauta): Resultado<AndamentoDaReuniao> {
      const acesso = daEquipe(sessao, reuniaoId)
      if (!acesso.ok) return acesso
      const { conta, reuniao } = acesso.dados
      const marcada = aplicarNaSituacao(ctx, reuniao, casoId, 'MARCAR_NAO_DISCUTIDO', conta.id)
      if (!marcada.ok) return marcada
      const caso = casos.obter(ctx, casoId)
      if (!caso) return falha(CODIGOS.NAO_ENCONTRADO, 'Caso não encontrado.')
      const emAnalise = aplicar(ctx, caso, 'MARCAR_NAO_DISCUTIDO', conta.id)
      if (!emAnalise.ok) return emAnalise
      reunioes.gravar(ctx, marcada.dados)
      casos.gravar(ctx, emAnalise.dados)
      notificarCasoNaoDiscutido(ctx, marcada.dados, emAnalise.dados)
      return sucesso(andamento(marcada.dados))
    },

    /**
     * US 126, 128, 129: "Encerrar reunião". Só quando nenhum Caso estiver aguardando ou em
     * discussão e a Ata tiver pelo menos um presente da Equipe e texto geral preenchido. Registra o
     * fim real, leva a Reunião a REALIZADA e torna a Ata só para leitura.
     */
    encerrarReuniao(sessao: Sessao, reuniaoId: string): Resultado<AndamentoDaReuniao> {
      const acesso = daEquipe(sessao, reuniaoId)
      if (!acesso.ok) return acesso
      const { conta, reuniao } = acesso.dados
      const encerrada = aplicarNaReuniao(ctx, reuniao, 'ENCERRAR', conta.id)
      if (!encerrada.ok) return encerrada
      const motivoPendentes = motivoDeCasosPendentes(reuniao)
      if (motivoPendentes) return falha(CODIGOS_DA_ATA.CASOS_PENDENTES_NA_REUNIAO, motivoPendentes)
      const pendencias = pendenciasDaAtaGravada(ctx, reuniao.id)
      if (Object.keys(pendencias).length > 0) {
        return falha(
          CODIGOS_DA_ATA.ATA_INCOMPLETA,
          'Para encerrar a Reunião, preencha os presentes da Equipe e o texto geral na Ata da Reunião.',
          pendencias,
        )
      }
      reunioes.gravar(ctx, encerrada.dados)
      return sucesso(andamento(encerrada.dados))
    },
  }
}
