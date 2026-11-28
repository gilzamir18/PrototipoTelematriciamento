import { completarSolicitacao } from '../caso/etapas'
import { transicionar, type AcaoDoCaso } from '../caso/maquina-de-estados'
import { casos, type Caso, type EventoDoCaso } from '../caso/repositorio'
import { diasAtras, type Contexto } from '../nucleo/contexto'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { hoje } from '../nucleo/datas'
import { registros, type SecoesDoRegistro } from '../registro/repositorio'
import { errosDoRegistro, registroVazio } from '../registro/secoes'
import { atas, errosDaAta } from '../reuniao/ata'
import {
  transicionarReuniao,
  transicionarSituacao,
  type AcaoDaReuniao,
  type AcaoNaSituacao,
  type SituacaoDoCaso,
} from '../reuniao/maquina-de-estados'
import { reunioes, type EventoDaReuniao, type Reuniao } from '../reuniao/repositorio'
import { errosDaReuniao, errosDoCasoNaReuniao } from '../reuniao/validacao'
import { usuariosSus } from '../usuario-sus/repositorio'
import { validarDadosDoUsuarioSus } from '../usuario-sus/validacao'

/**
 * Complemento dos dados de demonstração completos (Ticket #27; US 144–146):
 * fecha a cobertura de todos os estados da Reunião (`EM_ANDAMENTO`) e dá à Região Sul uma
 * Reunião pronta para condução e entrada direta na sala simulada do telematriciamento:
 * - `usuario-sonia-mendes` (`US-000084`, CPF mascarado `412.XXX.XXX-XX`, abaixo de `US-000085`..`US-000110`);
 * - `caso-em-andamento-sonia` (`MAT-<ano>-0131`, abaixo de `0132`..`0157`), da UBS Sinhá Saboia
 *   (eSF Babaçu, Sérgio Batista) enviado ao CAPS Geral Sul (Beatriz Monteiro + Natália Freitas);
 * - `reuniao-em-andamento-sonia`: remota, hoje às 09h, `EM_ANDAMENTO`, com `caso-em-andamento-sonia`
 *   em `EM_DISCUSSAO`, rascunho inicial do Registro do encontro (seção 1 concluída) e rascunho da Ata.
 *
 * Toda a carga passa pelas máquinas de estados e pelas validações das áreas, e todas as datas são
 * relativas ao `ctx.relogio()` (funciona em qualquer horário do dia e em qualquer ano).
 */
const USUARIO_ID = 'usuario-sonia-mendes'
const CASO_ID = 'caso-em-andamento-sonia'
const REUNIAO_ID = 'reuniao-em-andamento-sonia'
const SERGIO = 'conta-sergio-batista'
const BEATRIZ = 'conta-beatriz-monteiro'
const NATALIA = 'conta-natalia-freitas'
const EQUIPE_ID = 'equipe-caps-geral-sul'

function evoluirSituacao(acoes: AcaoNaSituacao[]): SituacaoDoCaso {
  let atual: SituacaoDoCaso | null = null
  for (const acao of acoes) {
    const proxima = transicionarSituacao(atual, acao)
    if (!proxima.ok) throw new Error(`Dados de demonstração (${REUNIAO_ID}): ${proxima.erro.mensagem}`)
    atual = proxima.dados
  }
  return atual!
}

function carregarUsuario(ctx: Contexto): void {
  const entrada = {
    nome: 'Sônia Mendes Ferreira',
    dataDeNascimento: '1977-03-10',
    municipio: 'Pacatuba',
    cpfCns: '412.XXX.XXX-XX',
  }
  const validado = validarDadosDoUsuarioSus(ctx, entrada)
  if (!validado.ok) {
    throw new Error(`Dados de demonstração (${USUARIO_ID}): ${JSON.stringify(validado.campos)}`)
  }
  const criadoEm = diasAtras(ctx, 45)
  usuariosSus.gravar(ctx, {
    id: USUARIO_ID,
    identificador: 'US-000084',
    ...validado.dados,
    criadoEm,
    criadoPor: SERGIO,
    alteradoEm: criadoEm,
    alteradoPor: SERGIO,
  })
}

function carregarCaso(ctx: Contexto): Caso {
  const passos: { acao: AcaoDoCaso; dias: number; contaId: string }[] = [
    { acao: 'CRIAR_SOLICITACAO', dias: 10, contaId: SERGIO },
    { acao: 'ENVIAR', dias: 9, contaId: SERGIO },
    { acao: 'ABRIR_PELA_EQUIPE', dias: 7, contaId: NATALIA },
    { acao: 'AGENDAR', dias: 5, contaId: BEATRIZ },
  ]
  const historico: EventoDoCaso[] = []
  for (const passo of passos) {
    const de = historico.at(-1)?.para ?? null
    const transicao = transicionar(de, passo.acao)
    if (!transicao.ok) throw new Error(`Dados de demonstração (${CASO_ID}): ${transicao.erro.mensagem}`)
    historico.push({ acao: passo.acao, de, para: transicao.dados.para, contaId: passo.contaId, em: diasAtras(ctx, passo.dias) })
  }
  const ultimo = historico[historico.length - 1]
  const caso: Caso = {
    id: CASO_ID,
    estado: ultimo.para,
    motivoDaConclusao: null,
    ubsId: 'ubs-sinha-saboia',
    protocolo: `MAT-${hoje(ctx, 9).slice(0, 4)}-0131`,
    solicitacao: completarSolicitacao({
      identificacao: {
        esfId: 'esf-babacu',
        dataDaSolicitacao: hoje(ctx, 10),
        usuarioSusId: USUARIO_ID,
        equipeId: EQUIPE_ID,
        classificacaoDeRisco: 'MEDIO',
        naturezaDoApoio: ['ASSISTENCIAL', 'TECNICO_PEDAGOGICO'],
        motivo: 'Usuária com sintomas ansiosos persistentes, insônia e sobrecarga após assumir os cuidados do pai idoso.',
      },
      contextualizacao: {
        pessoa: 'Mulher de 49 anos, diarista, reduziu a carga de trabalho para cuidar do pai acamado.',
        familia: 'Mora com o pai idoso e uma filha jovem que trabalha em tempo integral.',
        ambiente: 'Casa simples no bairro Sinhá Saboia, perto da UBS.',
        problemaNasPalavrasDaPessoa: '"Não consigo desligar a cabeça nem à noite e fico com medo de passar mal cuidando do meu pai."',
        problemaNaVisaoFamiliar: 'A filha relata choro frequente, cansaço extremo e perda de apetite da mãe.',
        problemaNaOpiniaoDaEsf: 'Transtorno de ansiedade com sobrecarga de cuidadora; precisa de cuidado compartilhado na RAPS.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 180),
        fatorDesencadeante: 'AVC do pai há cerca de 6 meses.',
        manifestacoesSintomaticas: 'Insônia, tensão muscular, taquicardia episódica e choro fácil.',
        evolucao: 'Piora progressiva nos últimos dois meses, com faltas às consultas de rotina.',
        intervencoesRealizadas: 'Consultas de enfermagem e médicas na UBS, escuta pela ACS e visita domiciliar.',
        compartilhamento: 'Discutido na reunião semanal da eSF Babaçu.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Pai (78 anos, acamado) e filha (23 anos).',
        redeDeApoio: 'Filha, vizinha próxima, ACS e grupo de convivência do CRAS.',
        condicoesDoTerritorio: 'Bairro com boa cobertura da UBS e CRAS próximo; transporte público irregular.',
        fatoresDeProtecaoERisco: 'Proteção: vínculo forte com a ACS e apoio da filha. Risco: sobrecarga física e emocional.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe busca apoio técnico-pedagógico e assistencial para organizar o cuidado da cuidadora na APS.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'PLANO_DE_CUIDADO'],
        outraNecessidade: '',
        objetivos: 'Pactuar cuidado longitudinal na APS, fortalecer a rede de apoio familiar e definir acompanhamento conjunto.',
        impactos: 'Dificuldade de manter consultas programadas na UBS.',
        sintese: 'Ansiedade e sobrecarga de cuidadora após AVC do pai; apoio para plano de cuidado compartilhado.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'PARCIALMENTE', observacoes: '', confirmacao: true },
    }),
    classificacaoDaEquipe: 'MEDIA',
    historico,
    criadoEm: historico[0].em,
    criadoPor: SERGIO,
    alteradoEm: ultimo.em,
    alteradoPor: ultimo.contaId,
  }
  casos.gravar(ctx, caso)
  return caso
}

function carregarReuniaoEmAndamento(ctx: Contexto): void {
  const dataDaReuniao = hoje(ctx)
  const emAgendamento = diasAtras(ctx, 5)
  const composicao = [NATALIA]
  const dia = {
    equipeId: EQUIPE_ID,
    modalidade: 'REMOTO' as const,
    data: dataDaReuniao,
    inicio: '09:00',
    local: null,
    composicao,
  }
  const dadosCaso = {
    horario: '09:00',
    duracaoEmMinutos: 60,
    participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
    objetivos: 'Avaliar sobrecarga da cuidadora e manejo dos sintomas ansiosos;\nPactuar acompanhamento compartilhado e apoio com o CRAS.',
  }
  const errosAgendamento = {
    ...errosDaReuniao({ ...ctx, relogio: () => new Date(emAgendamento) }, dia.equipeId, { ...dia, local: '' }),
    ...errosDoCasoNaReuniao(dia, dadosCaso),
  }
  if (Object.keys(errosAgendamento).length > 0) {
    throw new Error(`Dados de demonstração (${REUNIAO_ID}): ${JSON.stringify(errosAgendamento)}`)
  }

  // Garante `inicioReal <= inicioCaso <= agora(ctx)` no mesmo dia de Brasília em qualquer relógio.
  const agoraMs = ctx.relogio().getTime()
  const inicioDoDiaMs = new Date(`${dataDaReuniao}T00:00:00-03:00`).getTime()
  const inicioReal = new Date(Math.max(inicioDoDiaMs, agoraMs - 20 * 60_000)).toISOString()
  const inicioCaso = new Date(Math.max(inicioDoDiaMs, agoraMs - 15 * 60_000)).toISOString()

  const passos: { acao: AcaoDaReuniao; em: string; contaId: string; casoId?: string }[] = [
    { acao: 'AGENDAR_COM_CASO', em: emAgendamento, contaId: BEATRIZ, casoId: CASO_ID },
    { acao: 'INICIAR', em: inicioReal, contaId: BEATRIZ },
    { acao: 'ABRIR_CASO', em: inicioCaso, contaId: BEATRIZ, casoId: CASO_ID },
  ]
  const historico: EventoDaReuniao[] = []
  for (const passo of passos) {
    const de = historico.at(-1)?.para ?? null
    const transicao = transicionarReuniao(de, passo.acao)
    if (!transicao.ok) throw new Error(`Dados de demonstração (${REUNIAO_ID}): ${transicao.erro.mensagem}`)
    historico.push({
      acao: passo.acao,
      de,
      para: transicao.dados.para,
      contaId: passo.contaId,
      em: passo.em,
      ...(passo.casoId ? { casoId: passo.casoId } : {}),
    })
  }

  const reuniao: Reuniao = {
    id: REUNIAO_ID,
    ...dia,
    estado: historico[historico.length - 1].para,
    inicioReal,
    fimReal: null,
    casos: [
      {
        casoId: CASO_ID,
        ...dadosCaso,
        situacao: evoluirSituacao(['AGENDAR_COM_CASO', 'ABRIR_CASO']),
        inicioReal: inicioCaso,
        fimReal: null,
        incluidoEm: emAgendamento,
        incluidoPor: BEATRIZ,
      },
    ],
    historico,
    criadoEm: emAgendamento,
    criadoPor: BEATRIZ,
    alteradoEm: inicioCaso,
    alteradoPor: BEATRIZ,
  }
  reunioes.gravar(ctx, reuniao)

  const secoes: SecoesDoRegistro = {
    ...registroVazio(),
    discussao: {
      sintese: 'Usuária de 49 anos em acompanhamento na eSF Babaçu por ansiedade e insônia associadas à sobrecarga no cuidado do pai acamado.',
      consensos: 'Apoiar o cuidado longitudinal na UBS Sinhá Saboia, revisar medidas não farmacológicas para o sono e articular suporte com o CRAS.',
    },
  }
  const errosReg = errosDoRegistro(secoes, dataDaReuniao)
  if (Object.keys(errosReg).length > 0) {
    throw new Error(`Dados de demonstração do Registro (${CASO_ID}): ${JSON.stringify(errosReg)}`)
  }
  registros.gravar(ctx, {
    id: CASO_ID,
    casoId: CASO_ID,
    reuniaoId: REUNIAO_ID,
    ...secoes,
    criadoEm: inicioCaso,
    criadoPor: SERGIO,
    alteradoEm: inicioCaso,
    alteradoPor: NATALIA,
  })

  const presentes = [BEATRIZ, NATALIA]
  const textoGeral =
    'Reunião remota em andamento do CAPS Geral Sul com a eSF Babaçu (UBS Sinhá Saboia) para discussão do Caso S.M.F.'
  const errosAta = errosDaAta(presentes, textoGeral, [BEATRIZ, ...composicao])
  if (Object.keys(errosAta).length > 0) {
    throw new Error(`Dados de demonstração da Ata (${REUNIAO_ID}): ${JSON.stringify(errosAta)}`)
  }
  atas.gravar(ctx, {
    id: REUNIAO_ID,
    reuniaoId: REUNIAO_ID,
    presentes,
    textoGeral,
    criadoEm: inicioReal,
    criadoPor: BEATRIZ,
    alteradoEm: inicioCaso,
    alteradoPor: BEATRIZ,
  })
}

export const dadosDemo = definirDadosDemo({
  ordem: 88,
  versao: 1,
  carregar(ctx) {
    carregarUsuario(ctx)
    carregarCaso(ctx)
    carregarReuniaoEmAndamento(ctx)
  },
})
