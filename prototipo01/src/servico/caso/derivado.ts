/**
 * Caso derivado (ADR 0008; US 134, 135): quando o encerramento do encontro indica novo
 * matriciamento ("Sim" ou "A definir") e o Caso está em acompanhamento ou concluído, qualquer
 * Profissional da UBS do Caso pode abrir uma nova Solicitação em RASCUNHO a partir dele.
 *
 * A cópia leva as 6 etapas da Solicitação com a data de hoje, a confirmação desmarcada e sem os
 * Anexos; se o Serviço matriciador da origem não estiver mais ativo na Região, o campo vem vazio
 * para a UBS escolher uma Equipe ativa. O Caso de origem não é alterado.
 */
import type { Conta } from '../contas/repositorio'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { agora, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { unidades } from '../organizacao/repositorio'
import { registros } from '../registro/repositorio'
import { falha, sucesso, type Resultado } from '../resultado'
import { completarSolicitacao } from './etapas'
import {
  CODIGOS_DO_CASO,
  rotuloDoEstado,
  transicionar,
  type EstadoDoCaso,
  type MotivoDaConclusao,
} from './maquina-de-estados'
import { casos, type Caso } from './repositorio'
import { casoVisivel } from './visibilidade'

/** Resumo de um Caso vinculado (origem ou derivado), já filtrado por `casoVisivel`. */
export interface CasoVinculado {
  casoId: string
  protocolo: string | null
  estado: EstadoDoCaso
  motivoDaConclusao: MotivoDaConclusao | null
  rotuloDoEstado: string
  tema: string | null
  dataDaSolicitacao: string | null
  criadoEm: string
}

export type DisponibilidadeDeDerivacao = { disponivel: true } | { disponivel: false; motivo: string }

/** Vínculos de um Caso para a Conta que o lê: origem, derivados visíveis e se pode derivar agora. */
export interface VinculosDoCaso {
  casoDeOrigem: CasoVinculado | null
  casosDerivados: CasoVinculado[]
  novaSolicitacao: DisponibilidadeDeDerivacao
}

const ESTADOS_QUE_PERMITEM_DERIVAR: readonly EstadoDoCaso[] = ['EM_ACOMPANHAMENTO', 'CONCLUIDO']

function rotuloParaConta(conta: Conta, caso: Caso): string {
  if (conta.perfil === 'PROFISSIONAL_REFERENCIA' || conta.perfil === 'MATRICIADOR') {
    if (caso.estado === 'ENVIADO') return 'Recebida'
    if (caso.estado === 'AGUARDANDO_INFORMACOES') return 'Aguardando a UBS'
  }
  if (conta.perfil === 'COORDENADOR_RAPS' && caso.estado === 'AGUARDANDO_INFORMACOES') {
    return 'Aguardando a UBS'
  }
  return rotuloDoEstado(caso.estado, caso.motivoDaConclusao)
}

function resumirVinculo(conta: Conta, caso: Caso): CasoVinculado {
  const { identificacao, avaliacao } = completarSolicitacao(caso.solicitacao)
  return {
    casoId: caso.id,
    protocolo: caso.protocolo,
    estado: caso.estado,
    motivoDaConclusao: caso.motivoDaConclusao,
    rotuloDoEstado: rotuloParaConta(conta, caso),
    tema: avaliacao.sintese.trim() || identificacao.motivo.trim() || null,
    dataDaSolicitacao: identificacao.dataDaSolicitacao,
    criadoEm: caso.criadoEm,
  }
}

/** O resumo do Caso de origem, se existir e a Conta puder vê-lo. */
export function casoDeOrigemVisivel(ctx: Contexto, conta: Conta, caso: Caso): CasoVinculado | null {
  if (!caso.casoDeOrigemId) return null
  const origem = casoVisivel(ctx, conta, caso.casoDeOrigemId)
  return origem.ok ? resumirVinculo(conta, origem.dados) : null
}

/** Conferência da regra de elegibilidade do Caso de origem (sem conferir Perfil). */
function elegibilidadeDoCasoDeOrigem(ctx: Contexto, origem: Caso): DisponibilidadeDeDerivacao {
  if (!ESTADOS_QUE_PERMITEM_DERIVAR.includes(origem.estado)) {
    return {
      disponivel: false,
      motivo: 'Só é possível abrir uma nova Solicitação a partir de um Caso Em acompanhamento ou Concluído.',
    }
  }
  const registro = registros.obter(ctx, origem.id)
  if (!registro) {
    return {
      disponivel: false,
      motivo: 'Este Caso não tem Registro do encontro indicando novo matriciamento.',
    }
  }
  const novoMatriciamento = registro.encerramento.novoMatriciamento
  if (novoMatriciamento === 'SIM' || novoMatriciamento === 'A_DEFINIR') {
    return { disponivel: true }
  }
  if (novoMatriciamento === 'NAO') {
    return {
      disponivel: false,
      motivo: 'O encerramento do encontro indicou que não há previsão de novo matriciamento para este Caso.',
    }
  }
  return {
    disponivel: false,
    motivo: 'O encerramento do encontro ainda não indicou se haverá novo matriciamento.',
  }
}

/** Disponibilidade da ação "Nova solicitação a partir deste Caso" para uma Conta que já vê o Caso. */
export function disponibilidadeDeDerivacao(ctx: Contexto, conta: Conta, caso: Caso): DisponibilidadeDeDerivacao {
  if (conta.perfil !== 'PROFISSIONAL_UBS' || conta.ubsId !== caso.ubsId) {
    return {
      disponivel: false,
      motivo: 'Apenas Profissionais da UBS do Caso podem abrir uma nova Solicitação a partir dele.',
    }
  }
  return elegibilidadeDoCasoDeOrigem(ctx, caso)
}

/** Monta origem, derivados visíveis e disponibilidade de derivação para um Caso já visível à Conta. */
export function vinculosDoCasoParaConta(ctx: Contexto, conta: Conta, caso: Caso): VinculosDoCaso {
  const casosDerivados = casos
    .listar(ctx)
    .filter((candidato) => candidato.casoDeOrigemId === caso.id)
    .filter((candidato) => casoVisivel(ctx, conta, candidato.id).ok)
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm) || b.id.localeCompare(a.id))
    .map((candidato) => resumirVinculo(conta, candidato))

  return {
    casoDeOrigem: casoDeOrigemVisivel(ctx, conta, caso),
    casosDerivados,
    novaSolicitacao: disponibilidadeDeDerivacao(ctx, conta, caso),
  }
}

function equipeAtivaNaRegiao(ctx: Contexto, equipeId: string | null, ubsId: string): boolean {
  if (!equipeId) return false
  const ubs = unidades.obter(ctx, ubsId)
  const equipe = equipesDeMatriciamento.obter(ctx, equipeId)
  const caps = equipe ? unidades.obter(ctx, equipe.capsId) : undefined
  return Boolean(ubs && equipe?.ativa && caps?.ativa && caps.tipo === 'CAPS' && caps.regiaoId === ubs.regiaoId)
}

/**
 * Cria um Caso derivado em RASCUNHO a partir de `casoDeOrigemId` para um Profissional da UBS.
 * O Caso de origem não sofre nenhuma alteração; Anexos não são copiados.
 */
export function derivarCaso(
  ctx: Contexto,
  conta: Extract<Conta, { perfil: 'PROFISSIONAL_UBS' }>,
  casoDeOrigemId: string,
): Resultado<Caso> {
  const acesso = casoVisivel(ctx, conta, casoDeOrigemId)
  if (!acesso.ok) return acesso
  const origem = acesso.dados

  const elegivel = elegibilidadeDoCasoDeOrigem(ctx, origem)
  if (!elegivel.disponivel) {
    return falha(CODIGOS_DO_CASO.DERIVACAO_NAO_PERMITIDA, elegivel.motivo)
  }

  const transicao = transicionar(null, 'CRIAR_SOLICITACAO')
  if (!transicao.ok) return transicao

  const copia = structuredClone(completarSolicitacao(origem.solicitacao))
  copia.identificacao.dataDaSolicitacao = hoje(ctx)
  if (!equipeAtivaNaRegiao(ctx, copia.identificacao.equipeId, origem.ubsId)) {
    copia.identificacao.equipeId = null
  }
  copia.participacao.confirmacao = false

  const em = agora(ctx)
  const derivado: Caso = {
    id: ctx.gerarId(),
    estado: transicao.dados.para,
    motivoDaConclusao: null,
    ubsId: origem.ubsId,
    protocolo: null,
    casoDeOrigemId: origem.id,
    solicitacao: copia,
    classificacaoDaEquipe: null,
    pedidosDeInformacoes: [],
    devolucao: null,
    historico: [{ acao: 'CRIAR_SOLICITACAO', de: null, para: transicao.dados.para, contaId: conta.id, em }],
    criadoEm: em,
    criadoPor: conta.id,
    alteradoEm: em,
    alteradoPor: conta.id,
  }
  casos.gravar(ctx, derivado)
  return sucesso(derivado)
}
