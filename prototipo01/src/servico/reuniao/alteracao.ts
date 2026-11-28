/**
 * Alteração de uma Reunião agendada (spec #1, "Máquina de estados da Reunião"; US 96–100):
 * reagendar, mudar horário ou duração de um Caso, alterar composição, retirar Caso e cancelar.
 *
 * Só o Profissional de Referência da Equipe da Reunião faz estas operações, e só enquanto ela está
 * AGENDADA. A Reunião muda só por `aplicarNaReuniao` (`aplicar.ts`) e o Caso, só por `caso/aplicar.ts`.
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { aplicar } from '../caso/aplicar'
import { casos } from '../caso/repositorio'
import { contas, type Conta } from '../contas/repositorio'
import { equipesDeMatriciamento, type EquipeDeMatriciamento } from '../equipe/repositorio'
import type { Contexto } from '../nucleo/contexto'
import { ehDataValida, hoje } from '../nucleo/datas'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import {
  notificarAlteracaoDeComposicao,
  notificarCasoRetiradoDaReuniao,
  notificarHorarioDoCasoAlterado,
  notificarReuniaoCancelada,
  notificarReuniaoReagendada,
} from '../notificacoes/emitir'
import { aplicarNaReuniao } from './aplicar'
import type { PessoaDaReuniao, ReuniaoAgendada, ReuniaoParaLeitura } from './area'
import { avisosDeConflito, type AvisoDeConflito } from './conflitos'
import { ehFuturo } from './horarios'
import { perfisDaAcaoNaReuniao, transicionarReuniao, type AcaoDaReuniao } from './maquina-de-estados'
import { reunioes, type Reuniao } from './repositorio'
import { DURACAO_MAXIMA_EM_MINUTOS, errosDaComposicao, errosDoCasoNaReuniaoAgendada } from './validacao'

/** Nova data para a Reunião agendada (US 96): mantém os horários dos Casos no novo dia. */
export interface Reagendamento {
  reuniaoId: string
  /** `AAAA-MM-DD`. */
  data: string
}

/** Novo horário e/ou duração de um Caso numa Reunião agendada (US 97). */
export interface AlteracaoDeHorarioDoCaso {
  reuniaoId: string
  casoId: string
  /** `HH:MM`, em Brasília. */
  horario: string
  duracaoEmMinutos: number
}

/** Nova composição (ids das Contas dos Matriciadores) de uma Reunião agendada (US 98). */
export interface AlteracaoDeComposicao {
  reuniaoId: string
  composicao: string[]
}

/** O que os diálogos de alteração precisam: data mínima, limite de duração e Matriciadores ativos da Equipe. */
export interface OpcoesDeAlteracao {
  /** `true` enquanto a Reunião aceita alterações (AGENDADA): a tela só mostra as ações nesse caso. */
  alteravel: boolean
  hoje: string
  duracaoMaximaEmMinutos: number
  matriciadores: PessoaDaReuniao[]
}

type ContaDeReferencia = Extract<Conta, { perfil: 'PROFISSIONAL_REFERENCIA' }>

function pessoa(ctx: Contexto, contaId: string): PessoaDaReuniao {
  const conta = contas.obter(ctx, contaId)
  return { contaId, nome: conta?.nome ?? 'Conta removida', categoriaProfissional: conta?.categoriaProfissional ?? '' }
}

/** Junta os avisos de conflito de todos os Casos da Reunião, sem repetir a mesma mensagem. */
function avisosDeConflitoDaReuniao(ctx: Contexto, reuniao: Reuniao): AvisoDeConflito[] {
  const vistos = new Set<string>()
  const todos: AvisoDeConflito[] = []
  for (const item of reuniao.casos) {
    for (const aviso of avisosDeConflito(ctx, reuniao, item.casoId)) {
      const chave = `${aviso.tipo}|${aviso.mensagem}`
      if (vistos.has(chave)) continue
      vistos.add(chave)
      todos.push(aviso)
    }
  }
  return todos
}

export function operacoesDeAlteracao(ctx: Contexto, paraLeitura: (reuniao: Reuniao) => ReuniaoParaLeitura) {
  /** Confere que a Conta é o Profissional de Referência da Equipe ativa dona da Reunião. */
  function daReferencia(
    sessao: Sessao,
    reuniaoId: string,
    acao: AcaoDaReuniao,
  ): Resultado<{ conta: ContaDeReferencia; equipe: EquipeDeMatriciamento; reuniao: Reuniao }> {
    const autorizacao = autorizar(ctx, sessao, perfisDaAcaoNaReuniao(acao))
    if (!autorizacao.ok) return autorizacao
    const conta = autorizacao.dados as ContaDeReferencia
    const equipe = equipesDeMatriciamento.listar(ctx).find((item) => item.capsId === conta.capsId && item.ativa)
    if (!equipe) return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: o seu CAPS não tem Equipe de matriciamento ativa.')
    const reuniao = reunioes.obter(ctx, reuniaoId)
    if (!reuniao) return falha(CODIGOS.NAO_ENCONTRADO, 'Reunião de matriciamento não encontrada.')
    if (reuniao.equipeId !== equipe.id) {
      return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: só o Profissional de Referência da Equipe altera esta Reunião.')
    }
    return sucesso({ conta, equipe, reuniao })
  }

  return {
    /** Hoje, duração máxima e Matriciadores ativos da Equipe para os diálogos de alteração. */
    opcoesDeAlteracao(sessao: Sessao, reuniaoId: string): Resultado<OpcoesDeAlteracao> {
      const acesso = daReferencia(sessao, reuniaoId, 'REAGENDAR')
      if (!acesso.ok) return acesso
      const { equipe, reuniao } = acesso.dados
      return sucesso({
        alteravel: transicionarReuniao(reuniao.estado, 'REAGENDAR').ok,
        hoje: hoje(ctx),
        duracaoMaximaEmMinutos: DURACAO_MAXIMA_EM_MINUTOS,
        matriciadores: contas
          .listar(ctx)
          .filter((c) => c.perfil === 'MATRICIADOR' && c.ativa && c.equipeId === equipe.id)
          .map((c) => pessoa(ctx, c.id)),
      })
    },

    /** US 96: reagenda uma Reunião AGENDADA para outra data, mantendo os horários dos Casos no novo dia. */
    reagendar(sessao: Sessao, entrada: Reagendamento): Resultado<ReuniaoAgendada> {
      const acesso = daReferencia(sessao, entrada.reuniaoId, 'REAGENDAR')
      if (!acesso.ok) return acesso
      const { conta, reuniao } = acesso.dados
      const aplicada = aplicarNaReuniao(ctx, reuniao, 'REAGENDAR', conta.id)
      if (!aplicada.ok) return aplicada

      if (!ehDataValida(entrada.data)) {
        return falha(CODIGOS.CAMPOS_INVALIDOS, 'Corrija a data para reagendar a Reunião.', { data: 'Informe uma data válida.' })
      }
      if (entrada.data < hoje(ctx)) {
        return falha(CODIGOS.CAMPOS_INVALIDOS, 'Corrija a data para reagendar a Reunião.', {
          data: 'A data não pode estar no passado.',
        })
      }
      const agora = ctx.relogio()
      const horarioNoPassado =
        !ehFuturo(entrada.data, reuniao.inicio, agora) || reuniao.casos.some((item) => !ehFuturo(entrada.data, item.horario, agora))
      if (horarioNoPassado) {
        return falha(CODIGOS.CAMPOS_INVALIDOS, 'Corrija a data para reagendar a Reunião.', {
          data: 'Na data escolhida, o horário agendado já passou. Escolha outra data.',
        })
      }

      const atualizada: Reuniao = { ...aplicada.dados, data: entrada.data }
      reunioes.gravar(ctx, atualizada)
      notificarReuniaoReagendada(ctx, atualizada, reuniao.data)
      return sucesso({ ...paraLeitura(atualizada), avisos: avisosDeConflitoDaReuniao(ctx, atualizada) })
    },

    /** US 97: muda o horário ou a duração de um Caso de uma Reunião AGENDADA, com as mesmas regras do agendamento. */
    alterarHorarioDoCaso(sessao: Sessao, entrada: AlteracaoDeHorarioDoCaso): Resultado<ReuniaoAgendada> {
      const acesso = daReferencia(sessao, entrada.reuniaoId, 'MUDAR_HORARIO_DO_CASO')
      if (!acesso.ok) return acesso
      const { conta, reuniao } = acesso.dados
      const aplicada = aplicarNaReuniao(ctx, reuniao, 'MUDAR_HORARIO_DO_CASO', conta.id, entrada.casoId)
      if (!aplicada.ok) return aplicada

      const existente = reuniao.casos.find((item) => item.casoId === entrada.casoId)
      if (!existente) return falha(CODIGOS.NAO_ENCONTRADO, 'Este Caso não está nesta Reunião.')

      const brutos = errosDoCasoNaReuniaoAgendada(ctx, reuniao, {
        ...existente,
        horario: entrada.horario,
        duracaoEmMinutos: entrada.duracaoEmMinutos,
      })
      const campos: Record<string, string> = {}
      if (brutos['caso.horario']) campos.horario = brutos['caso.horario']
      if (brutos['caso.duracaoEmMinutos']) campos.duracaoEmMinutos = brutos['caso.duracaoEmMinutos']
      const total = Object.keys(campos).length
      if (total > 0) {
        return falha(
          CODIGOS.CAMPOS_INVALIDOS,
          total === 1 ? 'Corrija o campo indicado para alterar o horário.' : `Corrija os ${total} campos indicados para alterar o horário.`,
          campos,
        )
      }

      const atualizada: Reuniao = {
        ...aplicada.dados,
        casos: aplicada.dados.casos.map((item) =>
          item.casoId === entrada.casoId ? { ...item, horario: entrada.horario, duracaoEmMinutos: entrada.duracaoEmMinutos } : item,
        ),
      }
      reunioes.gravar(ctx, atualizada)
      notificarHorarioDoCasoAlterado(ctx, atualizada, entrada.casoId)
      return sucesso({ ...paraLeitura(atualizada), avisos: avisosDeConflito(ctx, atualizada, entrada.casoId) })
    },

    /** US 98: altera a composição (Matriciadores ativos da Equipe) de uma Reunião AGENDADA. */
    alterarComposicao(sessao: Sessao, entrada: AlteracaoDeComposicao): Resultado<ReuniaoAgendada> {
      const acesso = daReferencia(sessao, entrada.reuniaoId, 'ALTERAR_COMPOSICAO')
      if (!acesso.ok) return acesso
      const { conta, equipe, reuniao } = acesso.dados
      const aplicada = aplicarNaReuniao(ctx, reuniao, 'ALTERAR_COMPOSICAO', conta.id)
      if (!aplicada.ok) return aplicada

      const erro = errosDaComposicao(ctx, equipe.id, entrada.composicao)
      if (erro) return falha(CODIGOS.CAMPOS_INVALIDOS, erro, { composicao: erro })

      const atualizada: Reuniao = { ...aplicada.dados, composicao: [...new Set(entrada.composicao)] }
      reunioes.gravar(ctx, atualizada)
      notificarAlteracaoDeComposicao(ctx, atualizada, reuniao.composicao)
      return sucesso({ ...paraLeitura(atualizada), avisos: avisosDeConflitoDaReuniao(ctx, atualizada) })
    },

    /**
     * US 99: retira um Caso de uma Reunião AGENDADA, devolvendo-o a EM_ANALISE.
     * Se for o único Caso, a Reunião passa a CANCELADA (`RETIRAR_UNICO_CASO`).
     */
    retirarCaso(sessao: Sessao, { reuniaoId, casoId }: { reuniaoId: string; casoId: string }): Resultado<ReuniaoParaLeitura> {
      const acesso = daReferencia(sessao, reuniaoId, 'RETIRAR_CASO')
      if (!acesso.ok) return acesso
      const { conta, reuniao } = acesso.dados
      const unico = reuniao.casos.length === 1 && reuniao.casos[0].casoId === casoId
      const aplicada = aplicarNaReuniao(ctx, reuniao, unico ? 'RETIRAR_UNICO_CASO' : 'RETIRAR_CASO', conta.id, casoId)
      if (!aplicada.ok) return aplicada

      if (!reuniao.casos.some((item) => item.casoId === casoId)) {
        return falha(CODIGOS.NAO_ENCONTRADO, 'Este Caso não está nesta Reunião.')
      }
      const caso = casos.obter(ctx, casoId)
      if (!caso) return falha(CODIGOS.NAO_ENCONTRADO, 'Caso não encontrado.')
      const emAnalise = aplicar(ctx, caso, 'RETIRAR_DA_REUNIAO', conta.id)
      if (!emAnalise.ok) return emAnalise

      const atualizada: Reuniao = { ...aplicada.dados, casos: aplicada.dados.casos.filter((item) => item.casoId !== casoId) }
      reunioes.gravar(ctx, atualizada)
      casos.gravar(ctx, emAnalise.dados)
      notificarCasoRetiradoDaReuniao(ctx, reuniao, atualizada, emAnalise.dados)
      return sucesso(paraLeitura(atualizada))
    },

    /** US 100: cancela uma Reunião AGENDADA e devolve todos os seus Casos a EM_ANALISE. */
    cancelar(sessao: Sessao, reuniaoId: string): Resultado<ReuniaoParaLeitura> {
      const acesso = daReferencia(sessao, reuniaoId, 'CANCELAR')
      if (!acesso.ok) return acesso
      const { conta, reuniao } = acesso.dados
      const aplicada = aplicarNaReuniao(ctx, reuniao, 'CANCELAR', conta.id)
      if (!aplicada.ok) return aplicada

      const casosAtualizados = []
      for (const item of reuniao.casos) {
        const caso = casos.obter(ctx, item.casoId)
        if (!caso) return falha(CODIGOS.NAO_ENCONTRADO, 'Caso não encontrado.')
        const emAnalise = aplicar(ctx, caso, 'RETIRAR_DA_REUNIAO', conta.id)
        if (!emAnalise.ok) return emAnalise
        casosAtualizados.push(emAnalise.dados)
      }

      const atualizada: Reuniao = { ...aplicada.dados, casos: [] }
      reunioes.gravar(ctx, atualizada)
      for (const caso of casosAtualizados) casos.gravar(ctx, caso)
      notificarReuniaoCancelada(ctx, reuniao)
      return sucesso(paraLeitura(atualizada))
    },
  }
}
