import { autorizar } from '../autenticacao/autorizar'
import type { Sessao } from '../autenticacao/tipos'
import { contas, type Conta } from '../contas/repositorio'
import { definirArea } from '../nucleo/areas'
import { agora, type Contexto } from '../nucleo/contexto'
import { ehDataValida, hoje } from '../nucleo/datas'
import { equipesDeMatriciamento } from '../equipe/repositorio'
import { equipesDeSaudeDaFamilia, unidades, type TipoDeCaps } from '../organizacao/repositorio'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import { notificarEnvioRecebido, notificarRespostaInformacoes } from '../notificacoes/emitir'
import { usuariosSus } from '../usuario-sus/repositorio'
import {
  completarSolicitacao,
  errosDaEtapa,
  ETAPAS_DA_SOLICITACAO,
  ETAPAS_DE_2_A_6,
  etapaVazia,
  LIMITES_DA_SOLICITACAO,
  mesclarEtapa,
  pendenciasDaEtapa,
  pendenciasDaIdentificacao,
  situacaoDasEtapas,
  type EtapaDaSolicitacao,
  type SituacaoDaEtapa,
} from './etapas'
import { aplicar } from './aplicar'
import {
  casoDeOrigemVisivel,
  derivarCaso,
  vinculosDoCasoParaConta,
  type CasoVinculado,
  type VinculosDoCaso,
} from './derivado'
import { faltaParaEnviar, proximoProtocolo } from './envio'
import { casoDaUbsParaLista, casoParaLeitura, type CasoDaUbs, type CasoParaLeitura } from './leitura'
import { CODIGOS_DO_CASO, perfisDaAcao, rotuloDoEstado, transicionar, type EstadoDoCaso } from './maquina-de-estados'
import { responder } from './pedido-de-informacoes'
import {
  casos,
  type Caso,
  type ClassificacaoDeRisco,
  type Identificacao,
  type NaturezaDoApoio,
  type Solicitacao,
} from './repositorio'
import { casoVisivel } from './visibilidade'

export type {
  AvaliacaoDaEsf,
  Contextualizacao,
  FamiliaETerritorio,
  HistoriaEIntervencoes,
  Identificacao,
  NecessidadeDeApoio,
  Participacao,
  ParticipacaoEEnvio,
  Solicitacao,
} from './repositorio'
export type { CasoVinculado, DisponibilidadeDeDerivacao, VinculosDoCaso } from './derivado'
export type { EtapaDaSolicitacao, SituacaoDaEtapa } from './etapas'
export type { CasoDaUbs, CasoParaLeitura } from './leitura'

/** "Salvar rascunho" ou "Avançar" de uma das etapas 2 a 6: só os campos daquela etapa. */
export type EntradaDaEtapa = {
  [E in EtapaDaSolicitacao]: { casoId: string; etapa: E; dados: Partial<Solicitacao[E]> }
}[EtapaDaSolicitacao]

/** A Solicitação de um Caso (as 6 etapas), como a UBS a abre para continuar ou conferir no resumo. */
export interface SolicitacaoAberta extends Solicitacao {
  casoId: string
  estado: EstadoDoCaso
  rotuloDoEstado: string
  protocolo: string | null
  /** Caso de origem, quando esta Solicitação foi aberta a partir de outro Caso (ADR 0008). */
  casoDeOrigem: CasoVinculado | null
  ubs: { id: string; nome: string }
  etapas: SituacaoDaEtapa[]
  /** O Usuário(a) escolhido na etapa 1, com os dados do cadastro. */
  usuarioSus: {
    id: string
    identificador: string
    nome: string
    dataDeNascimento: string
    municipio: string
    cpfCns: string | null
  } | null
  alteradoEm: string
  /** Nome de quem salvou por último. */
  alteradoPor: string
}

/** Uma linha da lista "Solicitações" da UBS. */
export interface SolicitacaoDaUbs {
  casoId: string
  estado: EstadoDoCaso
  rotuloDoEstado: string
  protocolo: string | null
  dataDaSolicitacao: string | null
  /** Nome e identificador local do Usuário(a), se já escolhido. */
  usuarioSus: string | null
  /** Equipe solicitante (eSF). */
  esf: string | null
  alteradoEm: string
  alteradoPor: string
}

/** O que a etapa 1 oferece para escolher, e o que já vem preenchido numa Solicitação nova. */
export interface OpcoesDaSolicitacao {
  /** Unidade de Saúde (CSF/UBS): a UBS da Conta, só para leitura. */
  ubs: { id: string; nome: string }
  /** Equipe solicitante: as eSF da UBS da Conta. */
  esfs: { id: string; nome: string }[]
  /** Serviço matriciador: as Equipes de matriciamento ativas da Região da UBS, pelo CAPS. */
  servicosMatriciadores: { id: string; nome: string; tipoCaps: TipoDeCaps }[]
  sugestao: { esfId: string; dataDaSolicitacao: string }
  etapas: readonly string[]
  limites: typeof LIMITES_DA_SOLICITACAO
}

const IDENTIFICACAO_VAZIA: Identificacao = {
  esfId: null,
  dataDaSolicitacao: null,
  usuarioSusId: null,
  equipeId: null,
  classificacaoDeRisco: null,
  naturezaDoApoio: [],
  motivo: '',
}

const nomeDaConta = (ctx: Contexto, id: string) => contas.obter(ctx, id)?.nome ?? 'Conta removida'

function montarSolicitacaoAberta(ctx: Contexto, conta: Conta, caso: Caso): SolicitacaoAberta {
  const ubs = unidades.obter(ctx, caso.ubsId)
  const solicitacao = completarSolicitacao(caso.solicitacao)
  const { identificacao } = solicitacao
  const usuario = identificacao.usuarioSusId ? usuariosSus.obter(ctx, identificacao.usuarioSusId) : undefined
  return {
    casoId: caso.id,
    estado: caso.estado,
    rotuloDoEstado: rotuloDoEstado(caso.estado, caso.motivoDaConclusao),
    protocolo: caso.protocolo,
    casoDeOrigem: casoDeOrigemVisivel(ctx, conta, caso),
    ubs: { id: caso.ubsId, nome: ubs?.nome ?? '' },
    ...solicitacao,
    etapas: situacaoDasEtapas(solicitacao),
    usuarioSus: usuario
      ? {
          id: usuario.id,
          identificador: usuario.identificador,
          nome: usuario.nome,
          dataDeNascimento: usuario.dataDeNascimento,
          municipio: usuario.municipio,
          cpfCns: usuario.cpfCns,
        }
      : null,
    alteradoEm: caso.alteradoEm,
    alteradoPor: nomeDaConta(ctx, caso.alteradoPor),
  }
}

/** O Profissional da UBS vê os Casos da sua UBS, de todas as eSF. */
function casoDaUbs(ctx: Contexto, casoId: string, ubsId: string): Resultado<Caso> {
  const caso = casos.obter(ctx, casoId)
  if (!caso) return falha(CODIGOS.NAO_ENCONTRADO, 'Solicitação não encontrada.')
  if (caso.ubsId !== ubsId) return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão: esta Solicitação é de outra UBS.')
  return sucesso(caso)
}

function criarCaso(ctx: Contexto, ubsId: string, contaId: string): Resultado<Caso> {
  const transicao = transicionar(null, 'CRIAR_SOLICITACAO')
  if (!transicao.ok) return transicao
  const em = agora(ctx)
  return sucesso({
    id: ctx.gerarId(),
    estado: transicao.dados.para,
    motivoDaConclusao: null,
    ubsId,
    protocolo: null,
    solicitacao: {
      identificacao: IDENTIFICACAO_VAZIA,
      ...Object.fromEntries(ETAPAS_DE_2_A_6.map((etapa) => [etapa, etapaVazia(etapa)])),
    } as Solicitacao,
    historico: [{ acao: 'CRIAR_SOLICITACAO', de: null, para: transicao.dados.para, contaId, em }],
    criadoEm: em,
    criadoPor: contaId,
    alteradoEm: em,
    alteradoPor: contaId,
  })
}

/** Equipes de matriciamento ativas da Região, pelo nome do CAPS. */
function servicosMatriciadores(ctx: Contexto, regiaoId: string) {
  return equipesDeMatriciamento
    .listar(ctx)
    .flatMap((equipe) => {
      const caps = unidades.obter(ctx, equipe.capsId)
      return equipe.ativa && caps?.ativa && caps.tipo === 'CAPS' && caps.regiaoId === regiaoId
        ? [{ id: equipe.id, nome: caps.nome, tipoCaps: caps.tipoCaps }]
        : []
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

const RISCOS: readonly string[] = ['BAIXO', 'MEDIO', 'ALTO'] satisfies ClassificacaoDeRisco[]
const NATUREZAS: readonly string[] = ['TECNICO_PEDAGOGICO', 'ASSISTENCIAL'] satisfies NaturezaDoApoio[]

const milhar = (n: number) => n.toLocaleString('pt-BR')

/**
 * Valores que nem o rascunho aceita (US 48): texto acima do limite, data inexistente, eSF de outra
 * UBS, Equipe fora da Região ou inativa, Usuário do SUS inexistente. Campo vazio é permitido.
 */
function errosDaIdentificacao(ctx: Contexto, identificacao: Identificacao, ubsId: string): Record<string, string> {
  const erros: Record<string, string> = {}
  const { esfId, dataDaSolicitacao, usuarioSusId, equipeId, classificacaoDeRisco, naturezaDoApoio, motivo } =
    identificacao
  const ubs = unidades.obter(ctx, ubsId)
  if (esfId && equipesDeSaudeDaFamilia.obter(ctx, esfId)?.ubsId !== ubsId) erros.esfId = 'Escolha uma eSF da sua UBS.'
  if (dataDaSolicitacao && !ehDataValida(dataDaSolicitacao)) {
    erros.dataDaSolicitacao = 'Informe uma data da solicitação válida.'
  }
  if (usuarioSusId && !usuariosSus.obter(ctx, usuarioSusId)) {
    erros.usuarioSusId = 'Usuário do SUS não encontrado. Busque de novo ou cadastre.'
  }
  if (equipeId && !(ubs && servicosMatriciadores(ctx, ubs.regiaoId).some((e) => e.id === equipeId))) {
    erros.equipeId = 'Escolha uma Equipe de matriciamento ativa da sua Região.'
  }
  if (classificacaoDeRisco && !RISCOS.includes(classificacaoDeRisco)) {
    erros.classificacaoDeRisco = 'Escolha Baixo, Médio ou Alto.'
  }
  if (naturezaDoApoio.some((natureza) => !NATUREZAS.includes(natureza))) {
    erros.naturezaDoApoio = 'Escolha apoio técnico-pedagógico, assistencial ou os dois.'
  }
  if (motivo.length > LIMITES_DA_SOLICITACAO.motivo) {
    erros.motivo = `O Motivo do matriciamento pode ter até ${milhar(LIMITES_DA_SOLICITACAO.motivo)} caracteres.`
  }
  return erros
}

function criar(ctx: Contexto) {
  return {
    /** US 41: opções da etapa 1 para a UBS da Conta. */
    opcoesDaSolicitacao(sessao: Sessao): Resultado<OpcoesDaSolicitacao> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const ubs = unidades.obter(ctx, conta.ubsId)
      if (!ubs) return falha(CODIGOS.NAO_ENCONTRADO, 'A UBS desta Conta não foi encontrada.')
      return sucesso({
        ubs: { id: ubs.id, nome: ubs.nome },
        esfs: equipesDeSaudeDaFamilia
          .listar(ctx)
          .filter((esf) => esf.ubsId === ubs.id)
          .map(({ id, nome }) => ({ id, nome })),
        servicosMatriciadores: servicosMatriciadores(ctx, ubs.regiaoId),
        sugestao: { esfId: conta.esfId, dataDaSolicitacao: hoje(ctx) },
        etapas: ETAPAS_DA_SOLICITACAO,
        limites: LIMITES_DA_SOLICITACAO,
      })
    },

    /**
     * US 40, 41, 49, 51: "Salvar rascunho" e "Avançar" da etapa 1. Sem `casoId`, cria o Caso em
     * RASCUNHO (o Caso nasce no primeiro "Salvar rascunho" ou "Avançar"). O rascunho é salvo com
     * qualquer obrigatório vazio; `pendencias` diz quais faltam, para o "Avançar" avisar.
     */
    salvarIdentificacao(
      sessao: Sessao,
      entrada: { casoId?: string; identificacao: Partial<Identificacao> },
    ): Resultado<{ casoId: string; pendencias: Record<string, string>; alteradoEm: string }> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const base = entrada.casoId ? casos.obter(ctx, entrada.casoId) : undefined
      const identificacao: Identificacao = {
        ...(base?.solicitacao.identificacao ?? IDENTIFICACAO_VAZIA),
        ...entrada.identificacao,
      }
      const erros = errosDaIdentificacao(ctx, identificacao, conta.ubsId)
      const existente = entrada.casoId
        ? casoDaUbs(ctx, entrada.casoId, conta.ubsId)
        : criarCaso(ctx, conta.ubsId, conta.id)
      if (!existente.ok) return existente
      const caso = existente.dados
      const editado = aplicar(ctx, caso, 'EDITAR_SOLICITACAO', conta.id)
      if (!editado.ok) return editado
      if (Object.keys(erros).length > 0) return falha(CODIGOS.CAMPOS_INVALIDOS, 'Confira os campos destacados.', erros)
      const gravado = { ...editado.dados, solicitacao: { ...caso.solicitacao, identificacao } }
      casos.gravar(ctx, gravado)
      return sucesso({
        casoId: gravado.id,
        pendencias: pendenciasDaIdentificacao(identificacao),
        alteradoEm: gravado.alteradoEm,
      })
    },

    /**
     * US 43–47, 49–51: "Salvar rascunho", "Voltar" e "Avançar" das etapas 2 a 6. Grava só os campos
     * da etapa, com qualquer obrigatório vazio; `pendencias` diz quais faltam, para o "Avançar" avisar.
     */
    salvarEtapa(
      sessao: Sessao,
      entrada: EntradaDaEtapa,
    ): Resultado<{ casoId: string; pendencias: Record<string, string>; alteradoEm: string }> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      if (!ETAPAS_DE_2_A_6.includes(entrada.etapa)) return falha(CODIGOS.NAO_ENCONTRADO, 'Etapa da Solicitação não encontrada.')
      const existente = casoDaUbs(ctx, entrada.casoId, conta.ubsId)
      if (!existente.ok) return existente
      const caso = existente.dados
      const editado = aplicar(ctx, caso, 'EDITAR_SOLICITACAO', conta.id)
      if (!editado.ok) return editado
      const solicitacao = completarSolicitacao(caso.solicitacao)
      const dados = mesclarEtapa(entrada.etapa, solicitacao[entrada.etapa], entrada.dados)
      const erros = errosDaEtapa(ctx, entrada.etapa, dados)
      if (Object.keys(erros).length > 0) return falha(CODIGOS.CAMPOS_INVALIDOS, 'Confira os campos destacados.', erros)
      const gravado = { ...editado.dados, solicitacao: { ...solicitacao, [entrada.etapa]: dados } }
      casos.gravar(ctx, gravado)
      return sucesso({
        casoId: gravado.id,
        pendencias: pendenciasDaEtapa(entrada.etapa, dados),
        alteradoEm: gravado.alteradoEm,
      })
    },

    /**
     * US 59–64: "Confirmar envio". Manda a Solicitação à Equipe escolhida no modal, que passa a ser
     * o "Serviço matriciador" da etapa 1 (US 60). Exige a Equipe ativa da Região e todos os
     * obrigatórios das 6 etapas, com a confirmação; gera o protocolo, e a Solicitação fica só para
     * leitura (a máquina de estados recusa editar depois do Envio).
     */
    enviarSolicitacao(
      sessao: Sessao,
      entrada: { casoId: string; equipeId: string },
    ): Resultado<{ casoId: string; protocolo: string; equipe: { id: string; nome: string } }> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      const existente = casoDaUbs(ctx, entrada.casoId, conta.ubsId)
      if (!existente.ok) return existente
      const caso = existente.dados
      const transicao = transicionar(caso.estado, 'ENVIAR')
      if (!transicao.ok) return transicao
      const regiaoId = unidades.obter(ctx, caso.ubsId)?.regiaoId ?? ''
      const equipes = servicosMatriciadores(ctx, regiaoId)
      if (equipes.length === 0) {
        return falha(
          CODIGOS_DO_CASO.SEM_EQUIPE_ATIVA,
          'A sua Região não tem Equipe de matriciamento ativa, e a Solicitação não pode ser enviada agora. Ela continua salva como rascunho; procure o Coordenador da RAPS.',
        )
      }
      const equipe = equipes.find((e) => e.id === entrada.equipeId)
      if (!equipe) {
        return falha(CODIGOS.CAMPOS_INVALIDOS, 'Escolha a Equipe de matriciamento que receberá a Solicitação.', {
          equipeId: 'Escolha uma Equipe de matriciamento ativa da sua Região.',
        })
      }
      const atual = completarSolicitacao(caso.solicitacao)
      const solicitacao = { ...atual, identificacao: { ...atual.identificacao, equipeId: equipe.id } }
      const falta = faltaParaEnviar(solicitacao)
      if (Object.keys(falta).length > 0) {
        return falha(
          CODIGOS_DO_CASO.SOLICITACAO_INCOMPLETA,
          'A Solicitação não foi enviada. Para enviar, complete:',
          falta,
        )
      }
      const enviado = aplicar(ctx, caso, 'ENVIAR', conta.id)
      if (!enviado.ok) return enviado
      const protocolo = proximoProtocolo(ctx)
      const gravado = { ...enviado.dados, protocolo, solicitacao }
      casos.gravar(ctx, gravado)
      notificarEnvioRecebido(ctx, gravado)
      return sucesso({ casoId: caso.id, protocolo, equipe: { id: equipe.id, nome: equipe.nome } })
    },

    /** US 53: Solicitações da UBS da Conta, de todas as eSF, da alteração mais recente à mais antiga. */
    solicitacoesDaUbs(sessao: Sessao): Resultado<SolicitacaoDaUbs[]> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const { ubsId } = autorizacao.dados
      return sucesso(
        casos
          .listar(ctx)
          .filter((caso) => caso.ubsId === ubsId)
          .sort((a, b) => b.alteradoEm.localeCompare(a.alteradoEm))
          .map((caso) => {
            const { identificacao } = caso.solicitacao
            const usuario = identificacao.usuarioSusId && usuariosSus.obter(ctx, identificacao.usuarioSusId)
            const esf = identificacao.esfId && equipesDeSaudeDaFamilia.obter(ctx, identificacao.esfId)
            return {
              casoId: caso.id,
              estado: caso.estado,
              rotuloDoEstado: rotuloDoEstado(caso.estado, caso.motivoDaConclusao),
              protocolo: caso.protocolo,
              dataDaSolicitacao: identificacao.dataDaSolicitacao,
              usuarioSus: usuario ? `${usuario.nome} (${usuario.identificador})` : null,
              esf: esf ? esf.nome : null,
              alteradoEm: caso.alteradoEm,
              alteradoPor: nomeDaConta(ctx, caso.alteradoPor),
            }
          }),
      )
    },

    /**
     * US 30, 65: os Casos da UBS da Conta, de todas as eSF, da alteração mais recente à mais antiga,
     * com o estado em linguagem simples e a próxima ação da UBS ("Minhas Solicitações").
     */
    casosDaUbs(sessao: Sessao): Resultado<CasoDaUbs[]> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const { ubsId } = autorizacao.dados
      return sucesso(
        casos
          .listar(ctx)
          .filter((caso) => caso.ubsId === ubsId)
          .sort((a, b) => b.alteradoEm.localeCompare(a.alteradoEm))
          .map((caso) => casoDaUbsParaLista(ctx, caso)),
      )
    },

    /**
     * US 66: abre um Caso da UBS da Conta, de qualquer eSF, só para leitura: o cabeçalho e a
     * Solicitação para as abas. Não muda o Caso (só a Equipe o leva a "Em análise" ao abri-lo).
     */
    abrirCasoDaUbs(sessao: Sessao, casoId: string): Resultado<CasoParaLeitura> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const acesso = casoDaUbs(ctx, casoId, autorizacao.dados.ubsId)
      if (!acesso.ok) return acesso
      return sucesso(casoParaLeitura(ctx, acesso.dados))
    },

    /** US 53: abre a Solicitação de um Caso da UBS da Conta. */
    abrirSolicitacao(sessao: Sessao, casoId: string): Resultado<SolicitacaoAberta> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const acesso = casoDaUbs(ctx, casoId, autorizacao.dados.ubsId)
      if (!acesso.ok) return acesso
      return sucesso(montarSolicitacaoAberta(ctx, autorizacao.dados, acesso.dados))
    },

    /**
     * ADR 0008; US 134: "Nova solicitação a partir deste Caso". Cria um novo Caso em RASCUNHO com
     * a Solicitação copiada (data de hoje, confirmação desmarcada, sem Anexos) e ligado ao Caso de
     * origem, sem alterá-lo. Disponível para qualquer Profissional da UBS do Caso quando ele está
     * em EM_ACOMPANHAMENTO ou CONCLUIDO e o encerramento do encontro indicou novo matriciamento
     * "Sim" ou "A definir".
     */
    criarCasoDerivado(sessao: Sessao, casoDeOrigemId: string): Resultado<SolicitacaoAberta> {
      const autorizacao = autorizar(ctx, sessao, ['PROFISSIONAL_UBS'])
      if (!autorizacao.ok) return autorizacao
      const criado = derivarCaso(ctx, autorizacao.dados, casoDeOrigemId)
      if (!criado.ok) return criado
      return sucesso(montarSolicitacaoAberta(ctx, autorizacao.dados, criado.dados))
    },

    /**
     * ADR 0008; US 134, 135: links para o Caso de origem e para os Casos derivados visíveis à
     * Conta (via `casoVisivel`), além da disponibilidade de "Nova solicitação a partir deste Caso".
     */
    vinculosDoCaso(sessao: Sessao, casoId: string): Resultado<VinculosDoCaso> {
      const autorizacao = autorizar(ctx, sessao, [
        'PROFISSIONAL_UBS',
        'PROFISSIONAL_REFERENCIA',
        'MATRICIADOR',
        'COORDENADOR_RAPS',
      ])
      if (!autorizacao.ok) return autorizacao
      const acesso = casoVisivel(ctx, autorizacao.dados, casoId)
      if (!acesso.ok) return acesso
      return sucesso(vinculosDoCasoParaConta(ctx, autorizacao.dados, acesso.dados))
    },

    /**
     * US 67: a UBS do Caso (qualquer eSF dela) responde, num campo próprio, ao pedido de informações
     * da Equipe. A resposta é obrigatória e leva o Caso de volta a EM_ANALISE.
     */
    responderInformacoes(sessao: Sessao, entrada: { casoId: string; resposta: string }): Resultado<CasoParaLeitura> {
      const autorizacao = autorizar(ctx, sessao, perfisDaAcao('RESPONDER_INFORMACOES'))
      if (!autorizacao.ok) return autorizacao
      const conta = autorizacao.dados
      if (conta.perfil !== 'PROFISSIONAL_UBS') return falha(CODIGOS.SEM_PERMISSAO, 'Sem permissão.')
      const acesso = casoDaUbs(ctx, entrada.casoId, conta.ubsId)
      if (!acesso.ok) return acesso
      const aplicado = aplicar(ctx, acesso.dados, 'RESPONDER_INFORMACOES', conta.id)
      if (!aplicado.ok) return aplicado
      const caso = responder(ctx, aplicado.dados, entrada.resposta, conta.id)
      if (!caso.ok) return caso
      casos.gravar(ctx, caso.dados)
      notificarRespostaInformacoes(ctx, caso.dados)
      return sucesso(casoParaLeitura(ctx, caso.dados))
    },
  }
}

export const area = definirArea('caso', criar)

declare module '../nucleo/areas' {
  interface Areas {
    caso: ReturnType<typeof criar>
  }
}
