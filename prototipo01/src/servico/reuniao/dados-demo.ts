import { completarSolicitacao } from '../caso/etapas'
import { transicionar, type AcaoDoCaso } from '../caso/maquina-de-estados'
import { casos, type EventoDoCaso, type Identificacao, type Solicitacao } from '../caso/repositorio'
import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { usuariosSus } from '../usuario-sus/repositorio'
import { aplicarNaReuniao, incluirNaReuniao } from './aplicar'
import { transicionarReuniao, transicionarSituacao } from './maquina-de-estados'
import { reunioes, type Reuniao } from './repositorio'
import { errosDaReuniao, errosDoCasoNaReuniao, errosDoCasoNaReuniaoAgendada } from './validacao'

/**
 * Reuniões de matriciamento de demonstração, com IDs `reuniao-<modalidade>-<usuário>`:
 * - uma Reunião presencial AGENDADA do CAPS AD Norte, daqui a 4 dias às 9h, com o Caso
 *   `caso-reuniao-antonio` (UBS Santa Esperança, eSF Jacarandá), que a área `caso` deixou em
 *   REUNIAO_AGENDADA; o agendamento é o mesmo do histórico do Caso (há 12 dias, por Helena
 *   Vasconcelos).
 *
 * - na mesma Reunião, das 10:00 às 10:45, o Caso `caso-reuniao-cicero` da UBS Centro (eSF Aroeira),
 *   incluído há 6 dias: a Reunião tem Casos de 2 UBS, e cada UBS vê só o seu (US 103);
 * - `caso-em-analise-irene`, da UBS Centro (eSF Buriti), em análise no CAPS AD Norte, para a
 *   Equipe incluí-lo na Reunião.
 *
 * Os Casos daqui têm os protocolos `0144` e `0145`, abaixo dos das outras áreas, e os Usuários do
 * SUS os identificadores `US-000089` e `US-000090`, para o próximo Envio e o próximo cadastro
 * continuarem recebendo o número seguinte ao maior.
 *
 * Os registros passam pelas máquinas de estados e pelas validações do agendamento: dados que
 * quebrem uma regra param a carga com erro.
 */
function reuniaoPresencialDoAntonio(ctx: Contexto): Reuniao {
  const casoId = 'caso-reuniao-antonio'
  const caso = casos.obter(ctx, casoId)
  const agendamento = caso?.historico.find((evento) => evento.acao === 'AGENDAR')
  if (!caso || caso.estado !== 'REUNIAO_AGENDADA' || !agendamento) {
    throw new Error(`Dados de demonstração da Reunião: o Caso ${casoId} precisa estar com a Reunião agendada.`)
  }
  const reuniao = {
    equipeId: 'equipe-caps-ad-norte',
    modalidade: 'PRESENCIAL' as const,
    data: hoje(ctx, -4),
    inicio: '09:00',
    local: 'Sala de reuniões da UBS Santa Esperança',
    composicao: ['conta-fernanda-dias', 'conta-gustavo-pires'],
  }
  const doCaso = {
    horario: '09:00',
    duracaoEmMinutos: 60,
    participantes: { equipeDaUbs: true, usuario: false, familia: true, outros: null },
    objetivos:
      'Construir a abordagem do uso de álcool com o usuário, pactuar a proteção da família e definir o acompanhamento compartilhado com o CAPS AD.',
  }
  const erros = { ...errosDaReuniao(ctx, reuniao.equipeId, reuniao), ...errosDoCasoNaReuniao(reuniao, doCaso) }
  const transicao = transicionarReuniao(null, 'AGENDAR_COM_CASO')
  const situacao = transicionarSituacao(null, 'AGENDAR_COM_CASO')
  if (Object.keys(erros).length > 0 || !transicao.ok || !situacao.ok) {
    throw new Error(`Dados de demonstração da Reunião do Caso ${casoId}: ${JSON.stringify(erros)}`)
  }
  const { contaId, em } = agendamento
  return {
    id: 'reuniao-presencial-antonio',
    ...reuniao,
    estado: transicao.dados.para,
    inicioReal: null,
    fimReal: null,
    casos: [{ casoId, ...doCaso, situacao: situacao.dados, inicioReal: null, fimReal: null, incluidoEm: em, incluidoPor: contaId }],
    historico: [{ acao: 'AGENDAR_COM_CASO', de: null, para: transicao.dados.para, contaId, em, casoId }],
    criadoEm: em,
    criadoPor: contaId,
    alteradoEm: em,
    alteradoPor: contaId,
  }
}

const HELENA = 'conta-helena-vasconcelos'

const USUARIOS: [id: string, nome: string, nascimento: string, identificador: string][] = [
  ['usuario-cicero-bezerra', 'Cícero Bezerra Lima', '1973-05-12', 'US-000089'],
  ['usuario-irene-matos', 'Irene Matos Farias', '1987-10-30', 'US-000090'],
  ['usuario-valter-lima', 'Valter Lima Souza', '1967-08-19', 'US-000088'],
]

interface CasoDaUbsCentro {
  id: string
  contaId: string
  identificacao: Omit<Identificacao, 'dataDaSolicitacao'>
  /** Ações do Caso, da criação ao estado atual, com quem e há quantos dias. */
  passos: { acao: AcaoDoCaso; dias: number; contaId: string }[]
  sequencial: number
  etapas: (ctx: Contexto) => Omit<Solicitacao, 'identificacao'>
}

const CICERO: CasoDaUbsCentro = {
  id: 'caso-reuniao-cicero',
  contaId: 'conta-luana-prado',
  identificacao: {
    esfId: 'esf-aroeira',
    usuarioSusId: 'usuario-cicero-bezerra',
    equipeId: 'equipe-caps-ad-norte',
    classificacaoDeRisco: 'MEDIO',
    naturezaDoApoio: ['ASSISTENCIAL'],
    motivo: 'Usuário com uso diário de álcool, quedas em casa e faltas no trabalho.',
  },
  passos: [
    { acao: 'CRIAR_SOLICITACAO', dias: 20, contaId: 'conta-luana-prado' },
    { acao: 'ENVIAR', dias: 18, contaId: 'conta-luana-prado' },
    { acao: 'ABRIR_PELA_EQUIPE', dias: 15, contaId: 'conta-gustavo-pires' },
    { acao: 'AGENDAR', dias: 6, contaId: HELENA },
  ],
  sequencial: 145,
  etapas: (ctx) => ({
    contextualizacao: {
      pessoa: 'Homem, pedreiro, casado, dois filhos adultos.',
      familia: 'A esposa sustenta a casa com faxinas e pede ajuda à ACS.',
      ambiente: 'Casa própria; bar na esquina, onde ele passa as tardes.',
      problemaNasPalavrasDaPessoa: '"Eu bebo, mas paro quando quiser."',
      problemaNaVisaoFamiliar: 'A esposa teme perder a renda e as quedas dele em casa.',
      problemaNaOpiniaoDaEsf: 'Uso nocivo de álcool com prejuízo no trabalho e risco de quedas.',
    },
    historia: {
      inicioDoProblema: hoje(ctx, 1460),
      fatorDesencadeante: 'Desemprego há 4 anos.',
      manifestacoesSintomaticas: 'Tremores pela manhã, quedas e irritabilidade.',
      evolucao: 'Piorou no último ano; duas quedas com corte na cabeça.',
      intervencoesRealizadas: 'Consultas médicas e visitas da ACS.',
      compartilhamento: 'Discutido na reunião da eSF.',
    },
    familiaETerritorio: {
      configuracaoFamiliar: 'Esposa (49 anos) e dois filhos que moram em outro bairro.',
      redeDeApoio: 'Esposa, igreja do bairro e a ACS.',
      condicoesDoTerritorio: 'Bairro central com muitos bares e pouco lazer.',
      fatoresDeProtecaoERisco: 'Proteção: vínculo com a esposa. Risco: quedas e abstinência.',
    },
    avaliacao: {
      visaoDaEsf: 'A equipe quer apoio para abordar o uso de álcool sem romper o vínculo.',
      necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'PLANO_DE_CUIDADO'],
      outraNecessidade: '',
      objetivos: 'Construir o plano de cuidado com redução de danos.',
      impactos: '',
      sintese: 'Uso nocivo de álcool com quedas em casa',
    },
    participacao: { participacaoDaPessoa: 'PARCIALMENTE', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
  }),
}

const IRENE: CasoDaUbsCentro = {
  id: 'caso-em-analise-irene',
  contaId: 'conta-fabio-nogueira',
  identificacao: {
    esfId: 'esf-buriti',
    usuarioSusId: 'usuario-irene-matos',
    equipeId: 'equipe-caps-ad-norte',
    classificacaoDeRisco: 'ALTO',
    naturezaDoApoio: ['ASSISTENCIAL', 'TECNICO_PEDAGOGICO'],
    motivo: 'Usuária com uso de cocaína, gestante de 14 semanas, sem pré-natal regular.',
  },
  passos: [
    { acao: 'CRIAR_SOLICITACAO', dias: 5, contaId: 'conta-fabio-nogueira' },
    { acao: 'ENVIAR', dias: 4, contaId: 'conta-fabio-nogueira' },
    { acao: 'ABRIR_PELA_EQUIPE', dias: 2, contaId: 'conta-fernanda-dias' },
  ],
  sequencial: 144,
  etapas: (ctx) => ({
    contextualizacao: {
      pessoa: 'Mulher, vendedora ambulante, gestante de 14 semanas.',
      familia: 'Mora com a mãe e dois filhos pequenos.',
      ambiente: 'Casa da mãe, perto do terminal de ônibus.',
      problemaNasPalavrasDaPessoa: '"Quero que esse filho nasça bem."',
      problemaNaVisaoFamiliar: 'A mãe quer que ela pare de sair à noite.',
      problemaNaOpiniaoDaEsf: 'Uso de cocaína na gestação, com faltas ao pré-natal.',
    },
    historia: {
      inicioDoProblema: hoje(ctx, 900),
      fatorDesencadeante: 'Separação do companheiro.',
      manifestacoesSintomaticas: 'Insônia, perda de peso e faltas às consultas.',
      evolucao: 'Descobriu a gestação há um mês e pediu ajuda.',
      intervencoesRealizadas: 'Primeira consulta de pré-natal e testes rápidos.',
      compartilhamento: 'Ainda não compartilhado.',
    },
    familiaETerritorio: {
      configuracaoFamiliar: 'Mãe (60 anos) e dois filhos (4 e 7 anos).',
      redeDeApoio: 'Mãe e a ACS.',
      condicoesDoTerritorio: 'Região do terminal, com venda de drogas.',
      fatoresDeProtecaoERisco: 'Proteção: desejo de cuidar da gestação. Risco: uso na gestação.',
    },
    avaliacao: {
      visaoDaEsf: 'A equipe quer apoio para o cuidado compartilhado do pré-natal com o CAPS AD.',
      necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'ARTICULACAO_COM_A_RAPS'],
      outraNecessidade: '',
      objetivos: 'Pactuar o cuidado da gestante entre a eSF e o CAPS AD.',
      impactos: '',
      sintese: 'Uso de cocaína na gestação',
    },
    participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
  }),
}

const VALTER: CasoDaUbsCentro = {
  id: 'caso-em-analise-valter',
  contaId: 'conta-luana-prado',
  identificacao: {
    esfId: 'esf-aroeira',
    usuarioSusId: 'usuario-valter-lima',
    equipeId: 'equipe-caps-ad-norte',
    classificacaoDeRisco: 'MEDIO',
    naturezaDoApoio: ['TECNICO_PEDAGOGICO', 'ASSISTENCIAL'],
    motivo: 'Usuário com recaída recente no uso de álcool após perda do emprego; voltou à Análise após cancelamento da Reunião.',
  },
  passos: [
    { acao: 'CRIAR_SOLICITACAO', dias: 12, contaId: 'conta-luana-prado' },
    { acao: 'ENVIAR', dias: 11, contaId: 'conta-luana-prado' },
    { acao: 'ABRIR_PELA_EQUIPE', dias: 9, contaId: 'conta-fernanda-dias' },
    { acao: 'AGENDAR', dias: 7, contaId: HELENA },
    { acao: 'RETIRAR_DA_REUNIAO', dias: 3, contaId: HELENA },
  ],
  sequencial: 138,
  etapas: (ctx) => ({
    contextualizacao: {
      pessoa: 'Homem de 58 anos, motorista, desempregado há 3 meses.',
      familia: 'Mora com a irmã mais velha.',
      ambiente: 'Casa alugada no centro; passa o dia isolado.',
      problemaNasPalavrasDaPessoa: '"Voltei a beber quando perdi o serviço."',
      problemaNaVisaoFamiliar: 'A irmã relata tristeza e faltas às consultas na UBS.',
      problemaNaOpiniaoDaEsf: 'Recaída no uso de álcool associada a sintomas depressivos.',
    },
    historia: {
      inicioDoProblema: hoje(ctx, 1825),
      fatorDesencadeante: 'Demissão recente.',
      manifestacoesSintomaticas: 'Uso diário de álcool à noite, insônia e desânimo.',
      evolucao: 'Ficou dois anos em abstinência e recaiu há dois meses.',
      intervencoesRealizadas: 'Escuta na UBS e retomada de visitas da ACS.',
      compartilhamento: 'Discutido na reunião semanal da eSF.',
    },
    familiaETerritorio: {
      configuracaoFamiliar: 'Irmã (62 anos), principal rede de apoio.',
      redeDeApoio: 'Irmã, ACS e grupo de convivência do bairro.',
      condicoesDoTerritorio: 'Região central com fácil acesso a bebidas.',
      fatoresDeProtecaoERisco: 'Proteção: vínculo com a irmã e desejo de retomar o cuidado. Risco: isolamento.',
    },
    avaliacao: {
      visaoDaEsf: 'A equipe precisa de apoio para retomar o cuidado compartilhado após a recaída.',
      necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'PLANO_DE_CUIDADO'],
      outraNecessidade: '',
      objetivos: 'Reconstruir o plano de cuidado e definir o acompanhamento conjunto com o CAPS AD.',
      impactos: '',
      sintese: 'Recaída no uso de álcool após demissão; aguarda novo agendamento.',
    },
    participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
  }),
}

/** Reunião remota do CAPS AD Norte cancelada há 3 dias: o Caso do Valter voltou a EM_ANALISE (US 100). */
function reuniaoCanceladaDoValter(ctx: Contexto): Reuniao {
  const agendadaEm = diasAtras(ctx, 7)
  const canceladaEm = diasAtras(ctx, 3)
  const reuniao = {
    equipeId: 'equipe-caps-ad-norte',
    modalidade: 'REMOTO' as const,
    data: hoje(ctx, -2),
    inicio: '15:00',
    local: null,
    composicao: ['conta-fernanda-dias'],
  }
  const doCaso = {
    horario: '15:00',
    duracaoEmMinutos: 60,
    participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
    objetivos: 'Reconstruir o plano de cuidado após recaída.',
  }
  const naDataDoAgendamento = { ...ctx, relogio: () => new Date(agendadaEm) }
  const erros = {
    ...errosDaReuniao(naDataDoAgendamento, reuniao.equipeId, { ...reuniao, local: '' }),
    ...errosDoCasoNaReuniao(reuniao, doCaso),
  }
  const transicao = transicionarReuniao(null, 'AGENDAR_COM_CASO')
  const situacao = transicionarSituacao(null, 'AGENDAR_COM_CASO')
  if (Object.keys(erros).length > 0 || !transicao.ok || !situacao.ok) {
    throw new Error(`Dados de demonstração da Reunião cancelada: ${JSON.stringify(erros)}`)
  }
  const agendada: Reuniao = {
    id: 'reuniao-remota-valter',
    ...reuniao,
    estado: transicao.dados.para,
    inicioReal: null,
    fimReal: null,
    casos: [
      { casoId: VALTER.id, ...doCaso, situacao: situacao.dados, inicioReal: null, fimReal: null, incluidoEm: agendadaEm, incluidoPor: HELENA },
    ],
    historico: [{ acao: 'AGENDAR_COM_CASO', de: null, para: transicao.dados.para, contaId: HELENA, em: agendadaEm, casoId: VALTER.id }],
    criadoEm: agendadaEm,
    criadoPor: HELENA,
    alteradoEm: agendadaEm,
    alteradoPor: HELENA,
  }
  const cancelada = aplicarNaReuniao({ ...ctx, relogio: () => new Date(canceladaEm) }, agendada, 'CANCELAR', HELENA)
  if (!cancelada.ok) throw new Error(`Dados de demonstração da Reunião cancelada: ${cancelada.erro.mensagem}`)
  return { ...cancelada.dados, casos: [] }
}

function carregarCaso(ctx: Contexto, dados: CasoDaUbsCentro) {
  const historico: EventoDoCaso[] = []
  for (const passo of dados.passos) {
    const de = historico.at(-1)?.para ?? null
    const transicao = transicionar(de, passo.acao)
    if (!transicao.ok) throw new Error(`Dados de demonstração do Caso ${dados.id}: ${transicao.erro.mensagem}`)
    historico.push({ acao: passo.acao, de, para: transicao.dados.para, contaId: passo.contaId, em: diasAtras(ctx, passo.dias) })
  }
  const [criacao, envio] = dados.passos
  const ultimo = historico[historico.length - 1]
  casos.gravar(ctx, {
    id: dados.id,
    estado: ultimo.para,
    motivoDaConclusao: null,
    ubsId: 'ubs-centro',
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

/** Inclui o Caso do Cícero na Reunião do Antônio, pelo ponto único da Reunião, na data do histórico do Caso. */
function incluirCicero(ctx: Contexto, reuniao: Reuniao): Reuniao {
  const caso = {
    casoId: CICERO.id,
    horario: '10:00',
    duracaoEmMinutos: 45,
    participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
    objetivos: 'Pactuar a abordagem de redução de danos e o cuidado das quedas com a eSF e o CAPS AD.',
  }
  const erros = errosDoCasoNaReuniaoAgendada(ctx, reuniao, caso)
  const quando = new Date(diasAtras(ctx, 6))
  const incluida = incluirNaReuniao({ ...ctx, relogio: () => quando }, reuniao, caso, HELENA)
  if (Object.keys(erros).length > 0 || !incluida.ok) {
    throw new Error(`Dados de demonstração da Reunião do Caso ${CICERO.id}: ${JSON.stringify(incluida.ok ? erros : incluida.erro)}`)
  }
  return incluida.dados
}

export const dadosDemo = definirDadosDemo({
  ordem: 70,
  versao: 3,
  carregar(ctx) {
    const criadoEm = diasAtras(ctx, 30)
    for (const [id, nome, dataDeNascimento, identificador] of USUARIOS) {
      usuariosSus.gravar(ctx, {
        id,
        identificador,
        nome,
        dataDeNascimento,
        municipio: 'Fortaleza',
        cpfCns: null,
        criadoEm,
        criadoPor: 'conta-fabio-nogueira',
        alteradoEm: criadoEm,
        alteradoPor: 'conta-fabio-nogueira',
      })
    }
    for (const caso of [CICERO, IRENE, VALTER]) carregarCaso(ctx, caso)
    reunioes.gravar(ctx, incluirCicero(ctx, reuniaoPresencialDoAntonio(ctx)))
    reunioes.gravar(ctx, reuniaoCanceladaDoValter(ctx))
  },
})
