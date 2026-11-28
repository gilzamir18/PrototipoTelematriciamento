import { completarSolicitacao } from '../caso/etapas'
import { transicionar, type AcaoDoCaso } from '../caso/maquina-de-estados'
import { casos, type EventoDoCaso, type Identificacao, type Solicitacao } from '../caso/repositorio'
import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { registros, type SecoesDoRegistro } from '../registro/repositorio'
import { errosDoRegistro, pendenciasDoRegistro } from '../registro/secoes'
import { usuariosSus } from '../usuario-sus/repositorio'
import { atas, errosDaAta, pendenciasDaAta } from './ata'
import { transicionarReuniao, transicionarSituacao, type AcaoDaReuniao, type AcaoNaSituacao, type SituacaoDoCaso } from './maquina-de-estados'
import { reunioes, type CasoNaReuniao, type EventoDaReuniao, type Reuniao } from './repositorio'
import { errosDaReuniao, errosDoCasoNaReuniao } from './validacao'

/**
 * Dados de demonstração da Reunião já realizada, com Ata preenchida, um Caso discutido (encerrado,
 * com Registro do encontro só para leitura) e um Caso não discutido (de volta em análise, pronto
 * para ser reagendado em outra Reunião) — US 23, 124–129, 145:
 * - `reuniao-realizada-claudia`: presencial, CAPS Geral Norte (Carlos Gomes, Ana Lima e Tiago
 *   Rocha; presentes na Ata: Carlos Gomes e Ana Lima), realizada há 3 dias, das 09:00 às 10:45;
 * - `caso-discutido-claudia` (UBS Santa Esperança, eSF Ipê, Juliana Souza, `MAT-<ano>-0137`,
 *   `US-000096`): discutido das 09:05 às 09:58, em acompanhamento, com Registro completo;
 * - `caso-nao-discutido-edson` (UBS Centro, eSF Aroeira, Luana Prado, `MAT-<ano>-0138`,
 *   `US-000097`): marcado como não discutido por falta de tempo, de volta em análise.
 */
const CARLOS = 'conta-carlos-gomes'
const ANA = 'conta-ana-lima'
const REUNIAO_ID = 'reuniao-realizada-claudia'

const USUARIOS: [id: string, nome: string, nascimento: string, municipio: string, identificador: string][] = [
  ['usuario-claudia-ribeiro', 'Cláudia Ribeiro Gomes', '1982-04-18', 'Fortaleza', 'US-000096'],
  ['usuario-edson-moura', 'Edson Moura Costa', '1975-11-08', 'Fortaleza', 'US-000097'],
]

interface CasoDemoDaAta {
  id: string
  ubsId: string
  contaId: string
  identificacao: Omit<Identificacao, 'dataDaSolicitacao'>
  passos: { acao: AcaoDoCaso; dias: number; contaId: string }[]
  sequencial: number
  etapas: (ctx: Contexto) => Omit<Solicitacao, 'identificacao'>
}

const CLAUDIA: CasoDemoDaAta = {
  id: 'caso-discutido-claudia',
  ubsId: 'ubs-santa-esperanca',
  contaId: 'conta-juliana-souza',
  identificacao: {
    esfId: 'esf-ipe',
    usuarioSusId: 'usuario-claudia-ribeiro',
    equipeId: 'equipe-caps-geral-norte',
    classificacaoDeRisco: 'MEDIO',
    naturezaDoApoio: ['ASSISTENCIAL', 'TECNICO_PEDAGOGICO'],
    motivo: 'Usuária com sintomas depressivos após perda do emprego e sobrecarga no cuidado da mãe acamada.',
  },
  passos: [
    { acao: 'CRIAR_SOLICITACAO', dias: 18, contaId: 'conta-juliana-souza' },
    { acao: 'ENVIAR', dias: 17, contaId: 'conta-juliana-souza' },
    { acao: 'ABRIR_PELA_EQUIPE', dias: 15, contaId: ANA },
    { acao: 'AGENDAR', dias: 10, contaId: CARLOS },
    { acao: 'ENCERRAR_NA_REUNIAO', dias: 3, contaId: CARLOS },
  ],
  sequencial: 137,
  etapas: (ctx) => ({
    contextualizacao: {
      pessoa: 'Mulher, auxiliar administrativa desempregada há 6 meses, cuidadora principal da mãe.',
      familia: 'Mora com a mãe idosa e uma irmã que trabalha fora durante o dia.',
      ambiente: 'Casa simples, bem cuidada; sente-se isolada dentro de casa.',
      problemaNasPalavrasDaPessoa: '"Não tenho mais ânimo para nada e choro quase todo dia."',
      problemaNaVisaoFamiliar: 'A irmã percebe cansaço extremo e dificuldade para dormir.',
      problemaNaOpiniaoDaEsf: 'Episódio depressivo moderado associado à sobrecarga de cuidado.',
    },
    historia: {
      inicioDoProblema: hoje(ctx, 180),
      fatorDesencadeante: 'Demissão e agravamento da saúde da mãe.',
      manifestacoesSintomaticas: 'Tristeza persistente, insônia, fadiga e isolamento.',
      evolucao: 'Piora progressiva nos últimos 3 meses.',
      intervencoesRealizadas: 'Consultas de enfermagem, escuta qualificada e visita da ACS.',
      compartilhamento: 'Discutido na reunião semanal da eSF Ipê.',
    },
    familiaETerritorio: {
      configuracaoFamiliar: 'Mãe (74 anos) e irmã (39 anos).',
      redeDeApoio: 'Irmã, vizinha próxima e grupo de mulheres do CRAS.',
      condicoesDoTerritorio: 'Território com CRAS atuante e praça comunitária.',
      fatoresDeProtecaoERisco: 'Proteção: vínculo forte com a UBS. Risco: esgotamento da cuidadora.',
    },
    avaliacao: {
      visaoDaEsf: 'A equipe busca manejo compartilhado da depressão e articulação com o CRAS.',
      necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'PLANO_DE_CUIDADO'],
      outraNecessidade: '',
      objetivos: 'Pactuar cuidado longitudinal na APS e apoio do CAPS para a sobrecarga.',
      impactos: 'Dificuldade de manter o cuidado domiciliar da mãe sem apoio.',
      sintese: 'Sintomas depressivos moderados e sobrecarga de cuidado familiar.',
    },
    participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
  }),
}

const EDSON: CasoDemoDaAta = {
  id: 'caso-nao-discutido-edson',
  ubsId: 'ubs-centro',
  contaId: 'conta-luana-prado',
  identificacao: {
    esfId: 'esf-aroeira',
    usuarioSusId: 'usuario-edson-moura',
    equipeId: 'equipe-caps-geral-norte',
    classificacaoDeRisco: 'BAIXO',
    naturezaDoApoio: ['TECNICO_PEDAGOGICO'],
    motivo: 'Usuário com queixas de insônia persistente e ansiedade após mudança de turno no trabalho.',
  },
  passos: [
    { acao: 'CRIAR_SOLICITACAO', dias: 16, contaId: 'conta-luana-prado' },
    { acao: 'ENVIAR', dias: 15, contaId: 'conta-luana-prado' },
    { acao: 'ABRIR_PELA_EQUIPE', dias: 13, contaId: CARLOS },
    { acao: 'AGENDAR', dias: 9, contaId: CARLOS },
    { acao: 'MARCAR_NAO_DISCUTIDO', dias: 3, contaId: CARLOS },
  ],
  sequencial: 138,
  etapas: (ctx) => ({
    contextualizacao: {
      pessoa: 'Homem, vigia noturno há 1 ano, casado.',
      familia: 'Mora com a esposa e um filho adolescente.',
      ambiente: 'Casa própria em área central movimentada.',
      problemaNasPalavrasDaPessoa: '"Passo o dia acordado virando na cama e chego esgotado no serviço."',
      problemaNaVisaoFamiliar: 'A esposa nota irritabilidade e cansaço constante.',
      problemaNaOpiniaoDaEsf: 'Insônia crônica e sintomas ansiosos ligados ao trabalho noturno.',
    },
    historia: {
      inicioDoProblema: hoje(ctx, 240),
      fatorDesencadeante: 'Troca para escala noturna.',
      manifestacoesSintomaticas: 'Dificuldade para dormir durante o dia, irritabilidade e cefaleia.',
      evolucao: 'Sintomas estáveis, sem uso de medicação contínua.',
      intervencoesRealizadas: 'Orientações de higiene do sono na UBS.',
      compartilhamento: 'Levado pela ACS para discussão de equipe.',
    },
    familiaETerritorio: {
      configuracaoFamiliar: 'Esposa (46 anos) e filho (15 anos).',
      redeDeApoio: 'Esposa e colegas de trabalho.',
      condicoesDoTerritorio: 'Região central com acesso fácil à UBS.',
      fatoresDeProtecaoERisco: 'Proteção: vínculo familiar preservado. Risco: privação de sono crônica.',
    },
    avaliacao: {
      visaoDaEsf: 'A equipe precisa de orientações não farmacológicas para manejo da insônia.',
      necessidadesDeApoio: ['ORIENTACOES_TECNICO_PEDAGOGICAS'],
      outraNecessidade: '',
      objetivos: 'Orientar estratégias de manejo da insônia na APS sem medicalização desnecessária.',
      impactos: 'Queda na qualidade de vida e cansaço no trabalho.',
      sintese: 'Insônia e ansiedade associadas ao trabalho noturno.',
    },
    participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'PARCIALMENTE', observacoes: '', confirmacao: true },
  }),
}

function instanteEmBrasilia(data: string, hora: string): string {
  return new Date(`${data}T${hora}:00-03:00`).toISOString()
}

function carregarCaso(ctx: Contexto, dados: CasoDemoDaAta) {
  const historico: EventoDoCaso[] = []
  for (const passo of dados.passos) {
    const de = historico.at(-1)?.para ?? null
    const transicao = transicionar(de, passo.acao)
    if (!transicao.ok) throw new Error(`Dados de demonstração da Ata (Caso ${dados.id}): ${transicao.erro.mensagem}`)
    historico.push({ acao: passo.acao, de, para: transicao.dados.para, contaId: passo.contaId, em: diasAtras(ctx, passo.dias) })
  }
  const [criacao, envio] = dados.passos
  const ultimo = historico[historico.length - 1]
  casos.gravar(ctx, {
    id: dados.id,
    estado: ultimo.para,
    motivoDaConclusao: null,
    ubsId: dados.ubsId,
    protocolo: `MAT-${hoje(ctx, envio.dias).slice(0, 4)}-${String(dados.sequencial).padStart(4, '0')}`,
    solicitacao: completarSolicitacao({
      identificacao: { ...dados.identificacao, dataDaSolicitacao: hoje(ctx, criacao.dias) },
      ...dados.etapas(ctx),
    }),
    classificacaoDaEquipe: null,
    historico,
    criadoEm: historico[0].em,
    criadoPor: dados.contaId,
    alteradoEm: ultimo.em,
    alteradoPor: ultimo.contaId,
  })
}

export function carregarDadosDemoDaAta(ctx: Contexto): void {
  const criadoEm = diasAtras(ctx, 30)
  for (const [id, nome, dataDeNascimento, municipio, identificador] of USUARIOS) {
    usuariosSus.gravar(ctx, {
      id,
      identificador,
      nome,
      dataDeNascimento,
      municipio,
      cpfCns: null,
      criadoEm,
      criadoPor: 'conta-juliana-souza',
      alteradoEm: criadoEm,
      alteradoPor: 'conta-juliana-souza',
    })
  }
  carregarCaso(ctx, CLAUDIA)
  carregarCaso(ctx, EDSON)

  const dataDaReuniao = hoje(ctx, 3)
  const composicao = [ANA, 'conta-tiago-rocha']
  const dia = {
    equipeId: 'equipe-caps-geral-norte',
    modalidade: 'PRESENCIAL' as const,
    data: dataDaReuniao,
    inicio: '09:00',
    local: 'Auditório do CAPS Geral Norte',
    composicao,
  }
  const dadosClaudia = {
    horario: '09:00',
    duracaoEmMinutos: 60,
    participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
    objetivos: 'Definir o plano de cuidado longitudinal para os sintomas depressivos e articular o apoio familiar.',
  }
  const dadosEdson = {
    horario: '10:00',
    duracaoEmMinutos: 45,
    participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
    objetivos: 'Orientar o manejo não farmacológico da insônia e da ansiedade na APS.',
  }
  const emAgendamentoClaudia = diasAtras(ctx, 10)
  const emInclusaoEdson = diasAtras(ctx, 9)
  const errosAgendamento = {
    ...errosDaReuniao({ ...ctx, relogio: () => new Date(emAgendamentoClaudia) }, dia.equipeId, dia),
    ...errosDoCasoNaReuniao(dia, dadosClaudia),
    ...errosDoCasoNaReuniao(dia, dadosEdson),
  }
  if (Object.keys(errosAgendamento).length > 0) {
    throw new Error(`Dados de demonstração da Reunião realizada: ${JSON.stringify(errosAgendamento)}`)
  }

  const inicioReal = instanteEmBrasilia(dataDaReuniao, '09:02')
  const inicioClaudia = instanteEmBrasilia(dataDaReuniao, '09:05')
  const fimClaudia = instanteEmBrasilia(dataDaReuniao, '09:58')
  const emNaoDiscutido = instanteEmBrasilia(dataDaReuniao, '10:05')
  const fimReal = instanteEmBrasilia(dataDaReuniao, '10:15')

  const passosDaReuniao: { acao: AcaoDaReuniao; em: string; contaId: string; casoId?: string }[] = [
    { acao: 'AGENDAR_COM_CASO', em: emAgendamentoClaudia, contaId: CARLOS, casoId: CLAUDIA.id },
    { acao: 'INCLUIR_CASO', em: emInclusaoEdson, contaId: CARLOS, casoId: EDSON.id },
    { acao: 'INICIAR', em: inicioReal, contaId: CARLOS },
    { acao: 'ABRIR_CASO', em: inicioClaudia, contaId: CARLOS, casoId: CLAUDIA.id },
    { acao: 'ENCERRAR_CASO', em: fimClaudia, contaId: CARLOS, casoId: CLAUDIA.id },
    { acao: 'MARCAR_NAO_DISCUTIDO', em: emNaoDiscutido, contaId: CARLOS, casoId: EDSON.id },
    { acao: 'ENCERRAR', em: fimReal, contaId: CARLOS },
  ]
  const historico: EventoDaReuniao[] = []
  for (const passo of passosDaReuniao) {
    const de = historico.at(-1)?.para ?? null
    const transicao = transicionarReuniao(de, passo.acao)
    if (!transicao.ok) throw new Error(`Dados de demonstração da Reunião realizada: ${transicao.erro.mensagem}`)
    historico.push({
      acao: passo.acao,
      de,
      para: transicao.dados.para,
      contaId: passo.contaId,
      em: passo.em,
      ...(passo.casoId ? { casoId: passo.casoId } : {}),
    })
  }

  function evoluirSituacao(acoes: AcaoNaSituacao[]): SituacaoDoCaso {
    let atual: SituacaoDoCaso | null = null
    for (const acao of acoes) {
      const proxima = transicionarSituacao(atual, acao)
      if (!proxima.ok) throw new Error(`Dados de demonstração da Reunião realizada: ${proxima.erro.mensagem}`)
      atual = proxima.dados
    }
    return atual!
  }

  const casosNaReuniao: CasoNaReuniao[] = [
    {
      casoId: CLAUDIA.id,
      ...dadosClaudia,
      situacao: evoluirSituacao(['AGENDAR_COM_CASO', 'ABRIR_CASO', 'ENCERRAR_CASO']),
      inicioReal: inicioClaudia,
      fimReal: fimClaudia,
      incluidoEm: emAgendamentoClaudia,
      incluidoPor: CARLOS,
    },
    {
      casoId: EDSON.id,
      ...dadosEdson,
      situacao: evoluirSituacao(['INCLUIR_CASO', 'MARCAR_NAO_DISCUTIDO']),
      inicioReal: null,
      fimReal: null,
      incluidoEm: emInclusaoEdson,
      incluidoPor: CARLOS,
    },
  ]

  const reuniao: Reuniao = {
    id: REUNIAO_ID,
    ...dia,
    estado: historico[historico.length - 1].para,
    inicioReal,
    fimReal,
    casos: casosNaReuniao,
    historico,
    criadoEm: emAgendamentoClaudia,
    criadoPor: CARLOS,
    alteradoEm: fimReal,
    alteradoPor: CARLOS,
  }
  reunioes.gravar(ctx, reuniao)

  const secoesDoRegistro: SecoesDoRegistro = {
    discussao: {
      sintese: 'Usuária com episódio depressivo moderado ligado à perda do emprego e à sobrecarga no cuidado da mãe idosa.',
      consensos: 'Acompanhamento longitudinal na UBS Santa Esperança com reavaliação em 30 dias e articulação com o CRAS.',
    },
    apoio: {
      acoes: 'Revisão de estratégias de escuta qualificada e cuidado à cuidadora na APS.',
      tiposDeAcao: ['ORIENTACAO_TECNICA', 'DISCUSSAO_DE_CASO_FORMATIVA'],
      outroTipo: '',
      materiais: [],
    },
    encaminhamentos: {
      itens: [
        {
          responsavel: 'APS',
          acao: 'Consultas quinzenais com a enfermeira Juliana Souza e articulação com o grupo de mulheres do CRAS.',
          prazo: hoje(ctx, -10),
        },
        {
          responsavel: 'COMPARTILHADA',
          acao: 'Visita domiciliar conjunta para apoiar a organização da rotina de cuidado da mãe com a irmã.',
          prazo: hoje(ctx, -15),
        },
      ],
      compartilhadoComUsuario: 'SIM',
      validacao: { usuario: true, familia: true, outro: null },
    },
    participacao: {
      participou: 'SIM',
      formas: ['SINCRONA'],
      contribuicoes: 'Relatou alívio ao compartilhar a sobrecarga e concordou com o acompanhamento quinzenal e o contato com o CRAS.',
      pactuacao: 'SIM',
      observacoes: 'A irmã também se comprometeu a revezar o cuidado em dois turnos da semana.',
    },
    proximosPassos: {
      texto: 'Reavaliar resposta às ações pactuadas em 30 dias na reunião da eSF.',
    },
    encerramento: {
      construirPts: 'SIM',
      novoMatriciamento: 'A_DEFINIR',
    },
  }
  const errosReg = { ...errosDoRegistro(secoesDoRegistro, dataDaReuniao), ...pendenciasDoRegistro(secoesDoRegistro) }
  if (Object.keys(errosReg).length > 0) {
    throw new Error(`Dados de demonstração do Registro da Cláudia: ${JSON.stringify(errosReg)}`)
  }
  registros.gravar(ctx, {
    id: CLAUDIA.id,
    casoId: CLAUDIA.id,
    reuniaoId: REUNIAO_ID,
    ...secoesDoRegistro,
    criadoEm: inicioClaudia,
    criadoPor: 'conta-juliana-souza',
    alteradoEm: fimClaudia,
    alteradoPor: ANA,
  })

  const presentes = [CARLOS, ANA]
  const textoGeral =
    'Reunião presencial realizada no Auditório do CAPS Geral Norte com boa participação da eSF Ipê no Caso C.R.G. O Caso E.M.C. não pôde ser discutido por encerramento do tempo disponível e retornou à Análise para agendamento na próxima Reunião.'
  const errosAta = { ...errosDaAta(presentes, textoGeral, [CARLOS, ...composicao]), ...pendenciasDaAta(presentes, textoGeral) }
  if (Object.keys(errosAta).length > 0) {
    throw new Error(`Dados de demonstração da Ata: ${JSON.stringify(errosAta)}`)
  }
  atas.gravar(ctx, {
    id: REUNIAO_ID,
    reuniaoId: REUNIAO_ID,
    presentes,
    textoGeral,
    criadoEm: emNaoDiscutido,
    criadoPor: CARLOS,
    alteradoEm: fimReal,
    alteradoPor: CARLOS,
  })
}
