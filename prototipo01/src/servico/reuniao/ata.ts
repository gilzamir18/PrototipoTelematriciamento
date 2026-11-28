/**
 * Ata da Reunião de matriciamento (spec #1, "Ata da Reunião"; US 23, 125, 126, 127, 129):
 * - uma Ata por Reunião (`id` = `reuniaoId`), editada como rascunho pela Equipe da Reunião enquanto
 *   ela estiver EM_ANDAMENTO, com carimbo de última alteração;
 * - início e fim reais e a lista de Casos discutidos (com horários reais) e não discutidos são
 *   gerados pelo serviço a partir da Reunião;
 * - presentes da Equipe (entre o Profissional de Referência e a composição, pelo menos 1) e texto
 *   geral obrigatório (até 1.000 caracteres) são preenchidos pela Equipe;
 * - lida pela Equipe da Reunião e pelo Coordenador da RAPS; Profissional da UBS e Administrador não
 *   a acessam (`SEM_PERMISSAO`);
 * - fica só para leitura quando a Reunião é encerrada (`REALIZADA`).
 */
import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { contas, type Conta } from '../contas/repositorio'
import { colecao } from '../nucleo/colecao'
import { agora, type Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import type { CasoDaReuniao, Modalidade, PessoaDaReuniao, ReuniaoParaLeitura } from './area'
import type { EstadoDaReuniao } from './maquina-de-estados'
import { ehDaEquipeDaReuniao } from './participantes'
import { reunioes, type Reuniao } from './repositorio'

export const LIMITE_DO_TEXTO_DA_ATA = 1000

export const CODIGOS_DA_ATA = {
  /** Salvar a Ata antes de iniciar a Reunião ou depois que ela foi encerrada (US 129). */
  ATA_SO_PARA_LEITURA: 'ATA_SO_PARA_LEITURA',
  /** "Encerrar reunião" enquanto ainda há Caso aguardando ou em discussão (US 126). */
  CASOS_PENDENTES_NA_REUNIAO: 'CASOS_PENDENTES_NA_REUNIAO',
  /** "Encerrar reunião" com a Ata sem presentes da Equipe ou sem texto geral (US 126). */
  ATA_INCOMPLETA: 'ATA_INCOMPLETA',
} as const

/** Registro persistido da Ata de uma Reunião (`id` = `reuniaoId`). */
export interface AtaDaReuniao {
  id: string
  reuniaoId: string
  /** Ids das Contas presentes da Equipe da Reunião (Profissional de Referência e composição). */
  presentes: string[]
  /** Texto geral da Reunião (até 1.000 caracteres). */
  textoGeral: string
  criadoEm: string
  criadoPor: string
  alteradoEm: string
  alteradoPor: string
}

export const atas = colecao<AtaDaReuniao>('atas-da-reuniao')

/** Um Caso listado na Ata da Reunião. */
export interface CasoNaAta {
  casoId: string
  protocolo: string | null
  usuarioSus: string
  ubs: string
  horario: string
  fim: string
}

/** Um Caso discutido na Reunião, com os horários reais da discussão (US 125). */
export interface CasoDiscutidoNaAta extends CasoNaAta {
  inicioReal: string | null
  fimReal: string | null
}

/** A Ata da Reunião como a tela a mostra (editável em andamento para a Equipe; só leitura depois ou para o Coordenador). */
export interface AtaParaLeitura {
  reuniaoId: string
  estadoDaReuniao: EstadoDaReuniao
  rotuloDoEstadoDaReuniao: string
  equipe: { id: string; nome: string }
  modalidade: Modalidade
  data: string
  inicioAgendado: string
  local: string | null
  /** Gerados pelo sistema. */
  inicioReal: string | null
  fimReal: string | null
  /** Pessoas que podem ser marcadas como presentes: Profissional de Referência + composição. */
  equipeDaReuniao: PessoaDaReuniao[]
  /** Pessoas da Equipe marcadas como presentes. */
  presentes: PessoaDaReuniao[]
  casosDiscutidos: CasoDiscutidoNaAta[]
  casosNaoDiscutidos: CasoNaAta[]
  /** Casos que ainda aguardam ou estão em discussão (impedem encerrar a Reunião). */
  casosPendentes: CasoNaAta[]
  textoGeral: string
  limiteDoTexto: number
  /** A Conta pode salvar o rascunho da Ata agora. */
  editavel: boolean
  /** O que falta na Ata para encerrar a Reunião (`presentes`, `textoGeral`). */
  pendencias: Record<string, string>
  ultimaAlteracao: { por: string; em: string } | null
}

export interface RascunhoDaAta {
  reuniaoId: string
  presentes: string[]
  textoGeral: string
}

const PERFIS_QUE_LEEM_ATA = ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR', 'COORDENADOR_RAPS'] as const
const PERFIS_QUE_EDITAM_ATA = ['PROFISSIONAL_REFERENCIA', 'MATRICIADOR'] as const

function equipeCompleta(leitura: ReuniaoParaLeitura): PessoaDaReuniao[] {
  return [leitura.profissionalDeReferencia, ...leitura.composicao].filter((p): p is PessoaDaReuniao => p !== null)
}

function comoCasoNaAta(caso: CasoDaReuniao): CasoNaAta {
  return {
    casoId: caso.casoId,
    protocolo: caso.protocolo,
    usuarioSus: caso.usuarioSus,
    ubs: caso.ubs,
    horario: caso.horario,
    fim: caso.fim,
  }
}

/** Validações do rascunho da Ata: valores inválidos são recusados até no rascunho. */
export function errosDaAta(presentes: string[], textoGeral: string, equipeIds: readonly string[]): Record<string, string> {
  const campos: Record<string, string> = {}
  if (presentes.some((id) => !equipeIds.includes(id))) {
    campos.presentes = 'Os presentes da Equipe devem ser escolhidos entre o Profissional de Referência e a composição da Reunião.'
  }
  if (textoGeral.length > LIMITE_DO_TEXTO_DA_ATA) {
    campos.textoGeral = `O texto geral da Ata pode ter até ${LIMITE_DO_TEXTO_DA_ATA.toLocaleString('pt-BR')} caracteres.`
  }
  return campos
}

/** Pendências da Ata para encerrar a Reunião (US 126): pelo menos 1 presente da Equipe e texto geral obrigatório. */
export function pendenciasDaAta(presentes: readonly string[], textoGeral: string): Record<string, string> {
  const pendencias: Record<string, string> = {}
  if (presentes.length === 0) {
    pendencias.presentes = 'Marque pelo menos um presente da Equipe de matriciamento na Ata.'
  }
  if (!textoGeral.trim()) {
    pendencias.textoGeral = 'Preencha o texto geral da Ata da Reunião.'
  }
  return pendencias
}

/** Pendências da Ata gravada para uma Reunião. */
export function pendenciasDaAtaGravada(ctx: Contexto, reuniaoId: string): Record<string, string> {
  const ata = atas.obter(ctx, reuniaoId)
  return pendenciasDaAta(ata?.presentes ?? [], ata?.textoGeral ?? '')
}

/** Se ainda há Casos aguardando ou em discussão na Reunião, devolve a mensagem de bloqueio; senão `null`. */
export function motivoDeCasosPendentes(reuniao: Reuniao): string | null {
  const emDiscussao = reuniao.casos.filter((item) => item.situacao === 'EM_DISCUSSAO').length
  const aguardando = reuniao.casos.filter((item) => item.situacao === 'AGUARDANDO').length
  if (emDiscussao === 0 && aguardando === 0) return null
  if (emDiscussao > 0 && aguardando > 0) {
    return `Antes de encerrar a Reunião, encerre o Caso em discussão e resolva ${aguardando === 1 ? 'o Caso que aguarda' : `os ${aguardando} Casos que aguardam`}.`
  }
  if (emDiscussao > 0) return 'Antes de encerrar a Reunião, encerre o Caso que está em discussão.'
  return aguardando === 1
    ? 'Antes de encerrar a Reunião, discuta ou marque como não discutido o Caso que ainda aguarda.'
    : `Antes de encerrar a Reunião, discuta ou marque como não discutidos os ${aguardando} Casos que ainda aguardam.`
}

function podeLerAta(ctx: Contexto, conta: Conta, reuniao: Reuniao): boolean {
  if (conta.perfil === 'COORDENADOR_RAPS') return true
  return ehDaEquipeDaReuniao(ctx, conta, reuniao)
}

export function operacoesDaAta(ctx: Contexto, paraLeitura: (reuniao: Reuniao) => ReuniaoParaLeitura) {
  function montarAta(conta: Conta, reuniao: Reuniao): AtaParaLeitura {
    const leitura = paraLeitura(reuniao)
    const gravada = atas.obter(ctx, reuniao.id)
    const equipeDaReuniao = equipeCompleta(leitura)
    const presentesIds = gravada?.presentes ?? []
    const textoGeral = gravada?.textoGeral ?? ''
    const discutidos: CasoDiscutidoNaAta[] = leitura.casos
      .filter((caso) => caso.situacao === 'ENCERRADO')
      .sort((a, b) => (a.inicioReal ?? a.horario).localeCompare(b.inicioReal ?? b.horario))
      .map((caso) => ({ ...comoCasoNaAta(caso), inicioReal: caso.inicioReal, fimReal: caso.fimReal }))
    const naoDiscutidos = leitura.casos.filter((caso) => caso.situacao === 'NAO_DISCUTIDO').map(comoCasoNaAta)
    const pendentes = leitura.casos
      .filter((caso) => caso.situacao === 'AGUARDANDO' || caso.situacao === 'EM_DISCUSSAO')
      .map(comoCasoNaAta)

    return {
      reuniaoId: reuniao.id,
      estadoDaReuniao: reuniao.estado,
      rotuloDoEstadoDaReuniao: leitura.rotuloDoEstado,
      equipe: leitura.equipe,
      modalidade: leitura.modalidade,
      data: leitura.data,
      inicioAgendado: leitura.inicio,
      local: leitura.local,
      inicioReal: leitura.inicioReal,
      fimReal: leitura.fimReal,
      equipeDaReuniao,
      presentes: equipeDaReuniao.filter((pessoa) => presentesIds.includes(pessoa.contaId)),
      casosDiscutidos: discutidos,
      casosNaoDiscutidos: naoDiscutidos,
      casosPendentes: pendentes,
      textoGeral,
      limiteDoTexto: LIMITE_DO_TEXTO_DA_ATA,
      editavel: reuniao.estado === 'EM_ANDAMENTO' && ehDaEquipeDaReuniao(ctx, conta, reuniao),
      pendencias: pendenciasDaAta(presentesIds, textoGeral),
      ultimaAlteracao: gravada
        ? { por: contas.obter(ctx, gravada.alteradoPor)?.nome ?? 'Conta removida', em: gravada.alteradoEm }
        : null,
    }
  }

  return {
    /**
     * US 23, 125, 127, 129: devolve a Ata da Reunião para a Equipe da Reunião ou o Coordenador da
     * RAPS, ou `null` se a Reunião ainda não foi iniciada ou foi cancelada. Profissional da UBS,
     * Matriciador fora da composição, outra Equipe e Administrador recebem `SEM_PERMISSAO`.
     */
    ataDaReuniao(sessao: Sessao, reuniaoId: string): Resultado<AtaParaLeitura | null> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_QUE_LEEM_ATA)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const reuniao = reunioes.obter(ctx, reuniaoId)
      if (!reuniao) return falha(CODIGOS.NAO_ENCONTRADO, 'Reunião de matriciamento não encontrada.')
      if (!podeLerAta(ctx, conta, reuniao)) {
        return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: a Ata da Reunião é restrita à Equipe da Reunião e à Coordenação da RAPS.')
      }
      if (reuniao.estado !== 'EM_ANDAMENTO' && reuniao.estado !== 'REALIZADA') return sucesso(null)
      return sucesso(montarAta(conta, reuniao))
    },

    /**
     * US 125, 129: salva o rascunho da Ata da Reunião (presentes da Equipe e texto geral). Só a
     * Equipe da Reunião, e só enquanto a Reunião está EM_ANDAMENTO. Aceita campos vazios no
     * rascunho, mas recusa presentes fora da Equipe ou texto acima de 1.000 caracteres.
     */
    salvarAta(sessao: Sessao, entrada: RascunhoDaAta): Resultado<AtaParaLeitura> {
      const autorizacao = autorizar(ctx, sessao, PERFIS_QUE_EDITAM_ATA)
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const reuniao = reunioes.obter(ctx, entrada.reuniaoId)
      if (!reuniao) return falha(CODIGOS.NAO_ENCONTRADO, 'Reunião de matriciamento não encontrada.')
      if (!ehDaEquipeDaReuniao(ctx, conta, reuniao)) {
        return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: só a Equipe da Reunião preenche a Ata da Reunião.')
      }
      if (reuniao.estado !== 'EM_ANDAMENTO') {
        return falha(
          CODIGOS_DA_ATA.ATA_SO_PARA_LEITURA,
          reuniao.estado === 'REALIZADA'
            ? 'A Reunião já foi encerrada: a Ata da Reunião agora é só para leitura.'
            : 'A Ata da Reunião só pode ser preenchida depois que a Reunião for iniciada.',
        )
      }
      const leitura = paraLeitura(reuniao)
      const equipeIds = equipeCompleta(leitura).map((pessoa) => pessoa.contaId)
      const presentes = [...new Set(entrada.presentes)]
      const campos = errosDaAta(presentes, entrada.textoGeral, equipeIds)
      const total = Object.keys(campos).length
      if (total > 0) {
        return falha(
          CODIGOS.CAMPOS_INVALIDOS,
          total === 1 ? 'Corrija o campo indicado para salvar a Ata.' : `Corrija os ${total} campos indicados para salvar a Ata.`,
          campos,
        )
      }
      const anterior = atas.obter(ctx, reuniao.id)
      const em = agora(ctx)
      atas.gravar(ctx, {
        id: reuniao.id,
        reuniaoId: reuniao.id,
        presentes,
        textoGeral: entrada.textoGeral,
        criadoEm: anterior?.criadoEm ?? em,
        criadoPor: anterior?.criadoPor ?? conta.id,
        alteradoEm: em,
        alteradoPor: conta.id,
      })
      return sucesso(montarAta(conta, reuniao))
    },
  }
}
