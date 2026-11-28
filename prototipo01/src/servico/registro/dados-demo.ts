import { completarSolicitacao } from '../caso/etapas'
import { transicionar, type AcaoDoCaso } from '../caso/maquina-de-estados'
import { casos, type Caso, type EventoDoCaso, type Identificacao, type Solicitacao } from '../caso/repositorio'
import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { transicionarReuniao, transicionarSituacao, type AcaoNaSituacao } from '../reuniao/maquina-de-estados'
import { carregarDadosDemoDaConclusao } from '../analise/dados-demo-conclusao'
import { carregarDadosDemoDaAta } from '../reuniao/dados-demo-ata'
import { carregarDadosDemoDaSala } from '../reuniao/dados-demo-sala'
import { reunioes, type CasoNaReuniao, type EventoDaReuniao, type Reuniao } from '../reuniao/repositorio'
import { errosDaReuniao, errosDoCasoNaReuniao } from '../reuniao/validacao'
import { usuariosSus } from '../usuario-sus/repositorio'

/**
 * A Reunião de hoje, para demonstrar o andamento presencial e o Registro do encontro (US 104–106,
 * 112–122): `reuniao-presencial-mateus`, presencial, do CAPS Geral Norte (Carlos Gomes e a
 * Matriciadora Ana Lima), hoje às 14h, AGENDADA, com dois Casos da UBS Santa Esperança, cada um
 * AGUARDANDO no seu horário:
 * - `caso-reuniao-mateus` (eSF Ipê, Juliana Souza), às 14h, `MAT-<ano>-0139`;
 * - `caso-reuniao-lucia` (eSF Jacarandá, Renato Farias), às 15h, `MAT-<ano>-0140`.
 *
 * Os protocolos e os identificadores dos Usuários do SUS (`US-000094`, `US-000095`) ficam abaixo dos
 * das outras áreas, para o próximo Envio e o próximo cadastro continuarem na sequência. O histórico
 * dos Casos e da Reunião passa pelas máquinas de estados, ação por ação, e o agendamento passa pelas
 * validações da Reunião com o relógio do dia em que foi feito: dados que quebrem uma regra param a
 * carga com erro.
 */
const USUARIOS: [id: string, nome: string, nascimento: string, municipio: string, identificador: string][] = [
  ['usuario-mateus-saraiva', 'Mateus Saraiva', '1988-05-12', 'Fortaleza', 'US-000094'],
  ['usuario-lucia-melo', 'Lúcia Ferreira Melo', '1969-09-30', 'Fortaleza', 'US-000095'],
]

const CARLOS = 'conta-carlos-gomes'
const REUNIAO_ID = 'reuniao-presencial-mateus'

interface CasoDaReuniaoDeHoje {
  id: string
  contaId: string
  identificacao: Omit<Identificacao, 'dataDaSolicitacao'>
  criadoHa: number
  envio: { dias: number; sequencial: number }
  abertura: { contaId: string; dias: number }
  /** Há quantos dias o Profissional de Referência agendou o Caso nesta Reunião. */
  agendadoHa: number
  naReuniao: Pick<CasoNaReuniao, 'horario' | 'duracaoEmMinutos' | 'participantes' | 'objetivos'>
  etapas: (ctx: Contexto) => Omit<Solicitacao, 'identificacao'>
}

const CASOS: CasoDaReuniaoDeHoje[] = [
  {
    id: 'caso-reuniao-mateus',
    contaId: 'conta-juliana-souza',
    identificacao: {
      esfId: 'esf-ipe',
      usuarioSusId: 'usuario-mateus-saraiva',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: 'ALTO',
      naturezaDoApoio: ['ASSISTENCIAL'],
      motivo: 'Usuário de 37 anos com crises de pânico frequentes, idas repetidas à UPA e afastamento do trabalho.',
    },
    criadoHa: 14,
    envio: { dias: 13, sequencial: 139 },
    abertura: { contaId: 'conta-ana-lima', dias: 12 },
    agendadoHa: 5,
    naReuniao: {
      horario: '14:00',
      duracaoEmMinutos: 60,
      participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
      objetivos: 'Discutir o caso e a análise conjunta, definir condutas e responsabilidades e organizar o acompanhamento compartilhado.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Homem de 37 anos, motorista de aplicativo, afastado do trabalho há 2 meses.',
        familia: 'Mora com a esposa e uma filha de 8 anos.',
        ambiente: 'Apartamento alugado; evita sair de casa sozinho.',
        problemaNasPalavrasDaPessoa: '"Parece que vou morrer, o coração dispara e eu não consigo respirar."',
        problemaNaVisaoFamiliar: 'A esposa está assustada e não sabe como ajudar nas crises.',
        problemaNaOpiniaoDaEsf: 'Transtorno de pânico com agorafobia, com uso excessivo da UPA.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 150),
        fatorDesencadeante: 'Assalto durante uma corrida.',
        manifestacoesSintomaticas: 'Palpitações, falta de ar, medo de morrer e evitação de sair de casa.',
        evolucao: 'Cinco idas à UPA no último mês.',
        intervencoesRealizadas: 'Consulta médica, eletrocardiograma normal e orientações de respiração.',
        compartilhamento: 'Discutido na reunião da eSF.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Esposa (35 anos) e filha (8 anos).',
        redeDeApoio: 'Esposa, irmão e a igreja do bairro.',
        condicoesDoTerritorio: 'Bairro com violência urbana e assaltos frequentes.',
        fatoresDeProtecaoERisco: 'Proteção: apoio da esposa. Risco: perda de renda e isolamento.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe quer apoio no manejo das crises e na redução das idas à UPA.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'MANEJO_DE_CRISE'],
        outraNecessidade: '',
        objetivos: 'Definir o plano de cuidado e o manejo das crises na APS.',
        impactos: 'Atendimentos de urgência na UBS quase toda semana.',
        sintese: 'Crises de pânico com idas frequentes à UPA; foco no manejo das crises.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-reuniao-lucia',
    contaId: 'conta-renato-farias',
    identificacao: {
      esfId: 'esf-jacaranda',
      usuarioSusId: 'usuario-lucia-melo',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: 'MEDIO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO', 'ASSISTENCIAL'],
      motivo: 'Usuária de 56 anos em uso de benzodiazepínico há 10 anos, que pede para aumentar a dose.',
    },
    criadoHa: 10,
    envio: { dias: 9, sequencial: 140 },
    abertura: { contaId: 'conta-tiago-rocha', dias: 8 },
    agendadoHa: 4,
    naReuniao: {
      horario: '15:00',
      duracaoEmMinutos: 45,
      participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
      objetivos: 'Orientar a equipe sobre o desmame do benzodiazepínico e pactuar o cuidado com o CAPS.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 56 anos, costureira, viúva.',
        familia: 'Mora sozinha; o filho mora no mesmo bairro.',
        ambiente: 'Casa própria; frequenta o grupo de idosos da UBS.',
        problemaNasPalavrasDaPessoa: '"Sem o remédio eu não durmo de jeito nenhum."',
        problemaNaVisaoFamiliar: 'O filho acha que a mãe ficou dependente do remédio.',
        problemaNaOpiniaoDaEsf: 'Dependência de benzodiazepínico com insônia crônica.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 3650),
        fatorDesencadeante: 'Morte do marido.',
        manifestacoesSintomaticas: 'Insônia, ansiedade e pedidos de aumento de dose.',
        evolucao: 'Uso contínuo há 10 anos, com aumento da dose por conta própria.',
        intervencoesRealizadas: 'Consultas médicas e orientação sobre higiene do sono.',
        compartilhamento: 'Discutido com a farmácia da UBS.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Viúva; um filho (30 anos).',
        redeDeApoio: 'Filho, grupo de idosos e vizinhas.',
        condicoesDoTerritorio: 'Bairro tranquilo, com praça e grupo de caminhada.',
        fatoresDeProtecaoERisco: '',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe não sabe como conduzir o desmame com segurança.',
        necessidadesDeApoio: ['ORIENTACOES_TECNICO_PEDAGOGICAS', 'PLANO_DE_CUIDADO'],
        outraNecessidade: '',
        objetivos: 'Construir um plano de desmame gradual com a usuária.',
        impactos: '',
        sintese: 'Uso prolongado de benzodiazepínico; foco no plano de desmame.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'NAO', observacoes: '', confirmacao: true },
    }),
  },
]

function erroDaCarga(casoId: string, detalhe: string): never {
  throw new Error(`Dados de demonstração da Reunião de hoje (Caso ${casoId}): ${detalhe}`)
}

function carregarCaso(ctx: Contexto, dados: CasoDaReuniaoDeHoje): Caso {
  const passos: { acao: AcaoDoCaso; dias: number; contaId: string }[] = [
    { acao: 'CRIAR_SOLICITACAO', dias: dados.criadoHa, contaId: dados.contaId },
    { acao: 'ENVIAR', dias: dados.envio.dias, contaId: dados.contaId },
    { acao: 'ABRIR_PELA_EQUIPE', ...dados.abertura },
    { acao: 'AGENDAR', dias: dados.agendadoHa, contaId: CARLOS },
  ]
  const historico: EventoDoCaso[] = []
  for (const passo of passos) {
    const de = historico.at(-1)?.para ?? null
    const transicao = transicionar(de, passo.acao)
    if (!transicao.ok) erroDaCarga(dados.id, transicao.erro.mensagem)
    historico.push({ acao: passo.acao, de, para: transicao.dados.para, contaId: passo.contaId, em: diasAtras(ctx, passo.dias) })
  }
  const ultimo = historico[historico.length - 1]
  const caso: Caso = {
    id: dados.id,
    estado: ultimo.para,
    motivoDaConclusao: null,
    ubsId: 'ubs-santa-esperanca',
    protocolo: `MAT-${hoje(ctx, dados.envio.dias).slice(0, 4)}-${String(dados.envio.sequencial).padStart(4, '0')}`,
    solicitacao: completarSolicitacao({
      identificacao: { ...dados.identificacao, dataDaSolicitacao: hoje(ctx, dados.criadoHa) },
      ...dados.etapas(ctx),
    }),
    classificacaoDaEquipe: null,
    historico,
    criadoEm: historico[0].em,
    criadoPor: dados.contaId,
    alteradoEm: ultimo.em,
    alteradoPor: ultimo.contaId,
  }
  casos.gravar(ctx, caso)
  return caso
}

/** A Reunião, agendada com o primeiro Caso e com o segundo incluído depois, validada com o relógio de cada dia. */
function reuniaoDeHoje(ctx: Contexto, agendados: Caso[]): Reuniao {
  const dia = {
    equipeId: 'equipe-caps-geral-norte',
    modalidade: 'PRESENCIAL' as const,
    data: hoje(ctx),
    inicio: '14:00',
    local: 'Sala de reuniões do CAPS Geral Norte',
    composicao: ['conta-ana-lima'],
  }
  const historico: EventoDaReuniao[] = []
  const itens: CasoNaReuniao[] = CASOS.map((dados, posicao) => {
    const acao: AcaoNaSituacao = posicao === 0 ? 'AGENDAR_COM_CASO' : 'INCLUIR_CASO'
    const em = diasAtras(ctx, dados.agendadoHa)
    const naquelaHora = { ...ctx, relogio: () => new Date(em) }
    const erros = {
      ...(posicao === 0 ? errosDaReuniao(naquelaHora, dia.equipeId, dia) : {}),
      ...errosDoCasoNaReuniao(dia, dados.naReuniao),
    }
    if (Object.keys(erros).length > 0) erroDaCarga(dados.id, JSON.stringify(erros))
    if (agendados[posicao]?.estado !== 'REUNIAO_AGENDADA') erroDaCarga(dados.id, 'o Caso precisa estar com a Reunião agendada.')
    const transicao = transicionarReuniao(historico.at(-1)?.para ?? null, acao)
    const situacao = transicionarSituacao(null, acao)
    if (!transicao.ok || !situacao.ok) erroDaCarga(dados.id, 'ação fora da máquina de estados da Reunião.')
    historico.push({ acao, de: transicao.dados.de, para: transicao.dados.para, contaId: CARLOS, em, casoId: dados.id })
    return { casoId: dados.id, ...dados.naReuniao, situacao: situacao.dados, inicioReal: null, fimReal: null, incluidoEm: em, incluidoPor: CARLOS }
  })
  const ultimo = historico[historico.length - 1]
  return {
    id: REUNIAO_ID,
    ...dia,
    estado: ultimo.para,
    inicioReal: null,
    fimReal: null,
    casos: itens,
    historico,
    criadoEm: historico[0].em,
    criadoPor: CARLOS,
    alteradoEm: ultimo.em,
    alteradoPor: CARLOS,
  }
}

export const dadosDemo = definirDadosDemo({
  ordem: 80,
  versao: 4,
  carregar(ctx) {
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
    const agendados = CASOS.map((dados) => carregarCaso(ctx, dados))
    reunioes.gravar(ctx, reuniaoDeHoje(ctx, agendados))
    carregarDadosDemoDaAta(ctx)
    carregarDadosDemoDaSala(ctx)
    carregarDadosDemoDaConclusao(ctx)
  },
})
