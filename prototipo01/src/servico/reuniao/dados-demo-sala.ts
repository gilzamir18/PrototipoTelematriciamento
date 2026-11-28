import { anexos } from '../anexo/repositorio'
import { completarSolicitacao } from '../caso/etapas'
import { transicionar, type AcaoDoCaso } from '../caso/maquina-de-estados'
import { casos, type Caso, type EventoDoCaso, type Identificacao, type Solicitacao } from '../caso/repositorio'
import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { usuariosSus } from '../usuario-sus/repositorio'
import { transicionarReuniao, transicionarSituacao, type AcaoNaSituacao } from './maquina-de-estados'
import { reunioes, type CasoNaReuniao, type EventoDaReuniao, type Reuniao } from './repositorio'
import { errosDaReuniao, errosDoCasoNaReuniao } from './validacao'

/**
 * Dados de demonstração da Reunião remota do dia corrente (US 107–111, 123, 145):
 * - `reuniao-remota-beatriz`: remota, CAPS Geral Norte (Carlos Gomes + Ana Lima; Tiago Rocha fora
 *   da composição), hoje às 14h, AGENDADA, com 3 Casos de 2 UBS (14:25, 15:25 e 16:25):
 *   - `caso-sala-beatriz` (UBS Santa Esperança, eSF Ipê, Juliana Souza, `MAT-<ano>-0134`, `US-000086`,
 *     14:25–15:10), com um Anexo (`genograma-bns.pdf`) para o painel "Informações";
 *   - `caso-sala-diego` (UBS Centro, eSF Aroeira, Luana Prado, `MAT-<ano>-0135`, `US-000087`,
 *     15:25–16:10);
 *   - `caso-sala-eliane` (UBS Santa Esperança, eSF Jacarandá, Renato Farias, `MAT-<ano>-0136`,
 *     `US-000088`, 16:25–17:10).
 *
 * Protocolos (`0134`–`0136`) e identificadores (`US-000086`–`US-000088`) ficam abaixo dos das outras
 * áreas para manter a sequência do próximo Envio e do próximo cadastro.
 */
const CARLOS = 'conta-carlos-gomes'
const ANA = 'conta-ana-lima'
const REUNIAO_ID = 'reuniao-remota-beatriz'

const USUARIOS: [id: string, nome: string, nascimento: string, municipio: string, identificador: string][] = [
  ['usuario-beatriz-nogueira', 'Beatriz Nogueira Silva', '1991-07-22', 'Fortaleza', 'US-000086'],
  ['usuario-diego-santana', 'Diego Santana Rocha', '1984-02-14', 'Fortaleza', 'US-000087'],
  ['usuario-eliane-alves', 'Eliane Alves Castro', '1978-11-03', 'Fortaleza', 'US-000088'],
]

interface CasoDaSala {
  id: string
  ubsId: string
  contaId: string
  identificacao: Omit<Identificacao, 'dataDaSolicitacao'>
  criadoHa: number
  envio: { dias: number; sequencial: number }
  abertura: { contaId: string; dias: number }
  agendadoHa: number
  naReuniao: Pick<CasoNaReuniao, 'horario' | 'duracaoEmMinutos' | 'participantes' | 'objetivos'>
  etapas: (ctx: Contexto) => Omit<Solicitacao, 'identificacao'>
}

const CASOS: CasoDaSala[] = [
  {
    id: 'caso-sala-beatriz',
    ubsId: 'ubs-santa-esperanca',
    contaId: 'conta-juliana-souza',
    identificacao: {
      esfId: 'esf-ipe',
      usuarioSusId: 'usuario-beatriz-nogueira',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: 'ALTO',
      naturezaDoApoio: ['ASSISTENCIAL', 'TECNICO_PEDAGOGICO'],
      motivo: 'Usuária no pós-parto com choro frequente, insônia intensa e angústia para cuidar do recém-nascido.',
    },
    criadoHa: 11,
    envio: { dias: 10, sequencial: 134 },
    abertura: { contaId: ANA, dias: 9 },
    agendadoHa: 4,
    naReuniao: {
      horario: '14:25',
      duracaoEmMinutos: 45,
      participantes: { equipeDaUbs: true, usuario: true, familia: true, outros: null },
      objetivos:
        'Avaliar risco no puerpério e manejo clínico inicial;\nDefinir visitas domiciliares compartilhadas entre eSF e CAPS;\nOrganizar rede de apoio familiar.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 34 anos, técnica de enfermagem em licença-maternidade, puérpera há 40 dias.',
        familia: 'Mora com o companheiro e o bebê; mãe mora em outro bairro e ajuda nos fins de semana.',
        ambiente: 'Apartamento pequeno; passa o dia sozinha com o bebê.',
        problemaNasPalavrasDaPessoa: '"Tenho medo de não dar conta e não consigo dormir nem quando o bebê dorme."',
        problemaNaVisaoFamiliar: 'O companheiro nota irritabilidade, choro diário e exaustão constante.',
        problemaNaOpiniaoDaEsf: 'Quadro sugestivo de depressão pós-parto com necessidade de manejo compartilhado.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 35),
        fatorDesencadeante: 'Parto recente e sobrecarga nos cuidados iniciais.',
        manifestacoesSintomaticas: 'Choro fácil, insônia persistente, sentimento de culpa e perda de apetite.',
        evolucao: 'Piora nas últimas duas semanas, sem ideação suicida estruturada.',
        intervencoesRealizadas: 'Consulta puerperal, escuta qualificada e visita da ACS.',
        compartilhamento: 'Discutido na reunião semanal da eSF Ipê.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Companheiro (36 anos) e filho recém-nascido (1 mês).',
        redeDeApoio: 'Companheiro, mãe e grupo de gestantes/puérperas da UBS.',
        condicoesDoTerritorio: 'Bairro residencial com acesso regular à UBS e ao CRAS.',
        fatoresDeProtecaoERisco: 'Proteção: bom vínculo com a UBS e apoio do companheiro. Risco: privação de sono intensa.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe precisa de apoio psiquiátrico e psicológico para manejo seguro durante a amamentação.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'PLANO_DE_CUIDADO'],
        outraNecessidade: '',
        objetivos: 'Pactuar cuidado conjunto para depressão pós-parto e fortalecer a rede familiar.',
        impactos: 'Necessidade de acompanhamento semanal intensivo na APS.',
        sintese: 'Sintomas depressivos no puerpério com insônia intensa; apoio para manejo clínico e visita compartilhada.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-sala-diego',
    ubsId: 'ubs-centro',
    contaId: 'conta-luana-prado',
    identificacao: {
      esfId: 'esf-aroeira',
      usuarioSusId: 'usuario-diego-santana',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: 'MEDIO',
      naturezaDoApoio: ['ASSISTENCIAL'],
      motivo: 'Usuário com crises de ansiedade recorrentes no trabalho e dificuldade de adesão ao acompanhamento na UBS.',
    },
    criadoHa: 9,
    envio: { dias: 8, sequencial: 135 },
    abertura: { contaId: CARLOS, dias: 7 },
    agendadoHa: 3,
    naReuniao: {
      horario: '15:25',
      duracaoEmMinutos: 45,
      participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
      objetivos: 'Revisar plano terapêutico na APS;\nDefinir estratégias para melhorar a adesão às consultas.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Homem de 42 anos, atendente de comércio, divorciado.',
        familia: 'Mora sozinho; mantém contato frequente com a irmã.',
        ambiente: 'Casa alugada no centro; rotina de trabalho com metas rígidas.',
        problemaNasPalavrasDaPessoa: '"No meio do expediente o peito aperta e tenho vontade de sair correndo."',
        problemaNaVisaoFamiliar: 'A irmã relata afastamento social nos fins de semana.',
        problemaNaOpiniaoDaEsf: 'Transtorno de ansiedade generalizada com baixa adesão às consultas de retorno.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 210),
        fatorDesencadeante: 'Sobrecarga no trabalho após redução de pessoal.',
        manifestacoesSintomaticas: 'Taquicardia, sudorese, tensão muscular e insônia inicial.',
        evolucao: 'Crises semanais nos últimos 3 meses.',
        intervencoesRealizadas: 'Consulta médica e orientações de manejo de ansiedade.',
        compartilhamento: 'Levado pela ACS Luana Prado à reunião da eSF Aroeira.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Mora sozinho; irmã (39 anos) no bairro vizinho.',
        redeDeApoio: 'Irmã e colegas da igreja.',
        condicoesDoTerritorio: 'Região central com acesso fácil à UBS Centro.',
        fatoresDeProtecaoERisco: 'Proteção: vínculo com a irmã e emprego estável. Risco: abandono do cuidado.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe busca orientação para manejo farmacológico e grupos de acolhimento.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'ORIENTACOES_TECNICO_PEDAGOGICAS'],
        outraNecessidade: '',
        objetivos: 'Ajustar acompanhamento longitudinal na APS.',
        impactos: 'Faltas recorrentes nos agendamentos da UBS.',
        sintese: 'Crises de ansiedade no trabalho e baixa adesão ao seguimento na UBS.',
      },
      participacao: { participacaoDaPessoa: 'PARCIALMENTE', participacaoDaFamilia: 'NAO', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-sala-eliane',
    ubsId: 'ubs-santa-esperanca',
    contaId: 'conta-renato-farias',
    identificacao: {
      esfId: 'esf-jacaranda',
      usuarioSusId: 'usuario-eliane-alves',
      equipeId: 'equipe-caps-geral-norte',
      classificacaoDeRisco: 'BAIXO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO'],
      motivo: 'Usuária em luto prolongado após perda do pai, com queixas somáticas recorrentes e busca frequente por atendimento.',
    },
    criadoHa: 8,
    envio: { dias: 7, sequencial: 136 },
    abertura: { contaId: ANA, dias: 6 },
    agendadoHa: 2,
    naReuniao: {
      horario: '16:25',
      duracaoEmMinutos: 45,
      participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
      objetivos: 'Orientar a eSF no manejo do luto prolongado na APS;\nEvitar medicalização desnecessária.',
    },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 47 anos, merendeira escolar, casada.',
        familia: 'Mora com o esposo e dois filhos jovens.',
        ambiente: 'Casa própria; boa relação com a vizinhança.',
        problemaNasPalavrasDaPessoa: '"Desde que meu pai se foi, qualquer dor já me deixa desesperada."',
        problemaNaVisaoFamiliar: 'O esposo observa tristeza persistente e medo excessivo de doenças.',
        problemaNaOpiniaoDaEsf: 'Luto prolongado expresso por queixas somáticas frequentes.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 300),
        fatorDesencadeante: 'Falecimento do pai há 10 meses.',
        manifestacoesSintomaticas: 'Cefaleia, dores musculares, tristeza e medo de adoecer.',
        evolucao: 'Busca semanal por consultas sem achados orgânicos relevantes.',
        intervencoesRealizadas: 'Exames clínicos normais e consultas de acolhimento.',
        compartilhamento: 'Discutido na reunião da eSF Jacarandá.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Esposo (49 anos) e dois filhos (19 e 22 anos).',
        redeDeApoio: 'Família nuclear, amigas da escola e grupo de caminhada.',
        condicoesDoTerritorio: 'Bairro com praça e grupos comunitários ativos.',
        fatoresDeProtecaoERisco: 'Proteção: rede familiar e laboral preservadas. Risco: cronificação do luto.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe quer ferramentas de abordagem psicossocial para acolher o luto na APS.',
        necessidadesDeApoio: ['ORIENTACOES_TECNICO_PEDAGOGICAS'],
        outraNecessidade: '',
        objetivos: 'Qualificar o cuidado ao luto na UBS e fortalecer atividades grupais.',
        impactos: 'Alta frequência de consultas de demanda espontânea.',
        sintese: 'Luto prolongado com queixas somáticas recorrentes; apoio técnico-pedagógico à eSF.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
    }),
  },
]

function erroDaCarga(casoId: string, detalhe: string): never {
  throw new Error(`Dados de demonstração da Sala remota (Caso ${casoId}): ${detalhe}`)
}

function carregarCaso(ctx: Contexto, dados: CasoDaSala): Caso {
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
    ubsId: dados.ubsId,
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

export function carregarDadosDemoDaSala(ctx: Contexto): void {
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

  anexos.gravar(ctx, {
    id: 'anexo-genograma-beatriz',
    casoId: 'caso-sala-beatriz',
    categoria: 'GENOGRAMA',
    nome: 'genograma-bns.pdf',
    tipo: 'PDF',
    tamanho: 245_760,
    enviadoPor: 'conta-juliana-souza',
    enviadoEm: diasAtras(ctx, 11),
  })

  const dia = {
    equipeId: 'equipe-caps-geral-norte',
    modalidade: 'REMOTO' as const,
    data: hoje(ctx),
    inicio: '14:00',
    local: null,
    composicao: [ANA],
  }
  const historico: EventoDaReuniao[] = []
  const itens: CasoNaReuniao[] = CASOS.map((dados, posicao) => {
    const acao: AcaoNaSituacao = posicao === 0 ? 'AGENDAR_COM_CASO' : 'INCLUIR_CASO'
    const em = diasAtras(ctx, dados.agendadoHa)
    const naquelaHora = { ...ctx, relogio: () => new Date(em) }
    const erros = {
      ...(posicao === 0 ? errosDaReuniao(naquelaHora, dia.equipeId, { ...dia, local: '' }) : {}),
      ...errosDoCasoNaReuniao(dia, dados.naReuniao),
    }
    if (Object.keys(erros).length > 0) erroDaCarga(dados.id, JSON.stringify(erros))
    if (agendados[posicao]?.estado !== 'REUNIAO_AGENDADA') erroDaCarga(dados.id, 'o Caso precisa estar com a Reunião agendada.')
    const transicao = transicionarReuniao(historico.at(-1)?.para ?? null, acao)
    const situacao = transicionarSituacao(null, acao)
    if (!transicao.ok || !situacao.ok) erroDaCarga(dados.id, 'ação fora da máquina de estados da Reunião.')
    historico.push({ acao, de: transicao.dados.de, para: transicao.dados.para, contaId: CARLOS, em, casoId: dados.id })
    return {
      casoId: dados.id,
      ...dados.naReuniao,
      situacao: situacao.dados,
      inicioReal: null,
      fimReal: null,
      incluidoEm: em,
      incluidoPor: CARLOS,
    }
  })

  const ultimo = historico[historico.length - 1]
  const reuniao: Reuniao = {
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
  reunioes.gravar(ctx, reuniao)
}
