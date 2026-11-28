import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { registros, type SecoesDoRegistro } from '../registro/repositorio'
import { errosDoRegistro, pendenciasDoRegistro } from '../registro/secoes'
import { atas, errosDaAta, pendenciasDaAta } from '../reuniao/ata'
import {
  transicionarReuniao,
  transicionarSituacao,
  type AcaoDaReuniao,
  type AcaoNaSituacao,
  type SituacaoDoCaso,
} from '../reuniao/maquina-de-estados'
import { reunioes, type EventoDaReuniao, type Reuniao } from '../reuniao/repositorio'
import { errosDaReuniao, errosDoCasoNaReuniao } from '../reuniao/validacao'

/**
 * Dados de demonstração complementares para a conclusão do Caso e visualização de Registro e
 * Encaminhamentos pactuados (US 70, 71, 136, 137):
 * - `reuniao-realizada-raimunda`: Reunião realizada há 110 dias no CAPS Geral Norte para o
 *   `caso-concluido-raimunda` (`CONCLUIDO`, UBS Santa Esperança, eSF Ipê), com Ata e Registro do
 *   encontro completo contendo Encaminhamentos pactuados (APS, CAPS e Compartilhada), para que a
 *   UBS, a Equipe e o Coordenador da RAPS já vejam um Caso concluído com Registro + Encaminhamentos
 *   + PTS só para leitura imediatamente;
 * - `reuniao-realizada-joao`: Reunião realizada há 30 dias no CAPS i Norte para o
 *   `caso-acompanhamento-joao` (`EM_ACOMPANHAMENTO`, UBS Santa Esperança, eSF Jacarandá), com Ata
 *   e Registro do encontro completo contendo Encaminhamentos pactuados (APS e Compartilhada).
 */

interface ReuniaoRealizadaDemo {
  reuniaoId: string
  casoId: string
  equipeId: string
  profissionalDeReferenciaId: string
  composicao: string[]
  local: string
  agendadaDiasAtras: number
  realizadaDiasAtras: number
  inicio: string
  inicioRealHora: string
  inicioCasoHora: string
  fimCasoHora: string
  fimRealHora: string
  duracaoEmMinutos: number
  participantes: { equipeDaUbs: boolean; usuario: boolean; familia: boolean; outros: string | null }
  objetivos: string
  registroCriadoPor: string
  registroAlteradoPor: string
  secoes: (ctx: Contexto) => SecoesDoRegistro
  textoGeralAta: string
}

const REUNIOES_REALIZADAS: ReuniaoRealizadaDemo[] = [
  {
    reuniaoId: 'reuniao-realizada-raimunda',
    casoId: 'caso-concluido-raimunda',
    equipeId: 'equipe-caps-geral-norte',
    profissionalDeReferenciaId: 'conta-carlos-gomes',
    composicao: ['conta-ana-lima'],
    local: 'Sala de reuniões do CAPS Geral Norte',
    agendadaDiasAtras: 117,
    realizadaDiasAtras: 110,
    inicio: '09:00',
    inicioRealHora: '09:03',
    inicioCasoHora: '09:05',
    fimCasoHora: '09:50',
    fimRealHora: '10:00',
    duracaoEmMinutos: 60,
    participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
    objetivos: 'Pactuar plano seguro de retirada gradual do benzodiazepínico e apoio à higiene do sono na APS.',
    registroCriadoPor: 'conta-juliana-souza',
    registroAlteradoPor: 'conta-ana-lima',
    secoes: (ctx) => ({
      discussao: {
        sintese:
          'Usuária de 55 anos em uso contínuo de benzodiazepínico há quatro anos por insônia crônica, com bom vínculo com a eSF Ipê e sem sinais de gravidade psiquiátrica aguda.',
        consensos:
          'Conduzir desmame escalonado na UBS Santa Esperança com apoio técnico-pedagógico do CAPS Geral Norte e construir PTS focado em higiene do sono e convivência comunitária.',
      },
      apoio: {
        acoes: 'Orientação técnica sobre protocolo de desprescrição segura de benzodiazepínicos na APS.',
        tiposDeAcao: ['ORIENTACAO_TECNICA', 'ESTUDO_DE_PROTOCOLO'],
        outroTipo: '',
        materiais: [],
      },
      encaminhamentos: {
        itens: [
          {
            responsavel: 'APS',
            acao: 'Consultas quinzenais na UBS Santa Esperança para redução escalonada da dose e orientações de higiene do sono.',
            prazo: hoje(ctx, 90),
          },
          {
            responsavel: 'CAPS',
            acao: 'Garantir retaguarda técnica da psiquiatria do CAPS Geral Norte caso surjam sintomas de abstinência.',
            prazo: hoje(ctx, 80),
          },
          {
            responsavel: 'COMPARTILHADA',
            acao: 'Reavaliar a adesão ao plano de retirada e a melhora do sono entre eSF Ipê e CAPS após 45 dias.',
            prazo: hoje(ctx, 65),
          },
        ],
        compartilhadoComUsuario: 'SIM',
        validacao: { usuario: true, familia: false, outro: null },
      },
      participacao: {
        participou: 'SIM',
        formas: ['SINCRONA'],
        contribuicoes: 'Manifestou desejo de reduzir a medicação com segurança e concordou com as consultas quinzenais.',
        pactuacao: 'SIM',
        observacoes: 'Comprometeu-se a registrar o padrão de sono e participar do grupo de idosas do bairro.',
      },
      proximosPassos: {
        texto: 'Acompanhar evolução na UBS por 90 dias e concluir o matriciamento após suspensão segura da medicação.',
      },
      encerramento: {
        construirPts: 'SIM',
        novoMatriciamento: 'NAO',
      },
    }),
    textoGeralAta:
      'Reunião presencial realizada na Sala de reuniões do CAPS Geral Norte com a eSF Ipê. Discutido o Caso R.C.B. com pactuação de retirada gradual do benzodiazepínico e construção de PTS compartilhado.',
  },
  {
    reuniaoId: 'reuniao-realizada-joao',
    casoId: 'caso-acompanhamento-joao',
    equipeId: 'equipe-caps-i-norte',
    profissionalDeReferenciaId: 'conta-marcos-pacheco',
    composicao: ['conta-isabela-castro'],
    local: 'Sala de matriciamento do CAPS i Norte',
    agendadaDiasAtras: 37,
    realizadaDiasAtras: 30,
    inicio: '14:00',
    inicioRealHora: '14:02',
    inicioCasoHora: '14:05',
    fimCasoHora: '14:55',
    fimRealHora: '15:05',
    duracaoEmMinutos: 60,
    participantes: { equipeDaUbs: true, usuario: true, familia: true, outros: null },
    objetivos: 'Organizar o acompanhamento escolar e familiar do adolescente na APS com suporte do CAPS i.',
    registroCriadoPor: 'conta-renato-farias',
    registroAlteradoPor: 'conta-marcos-pacheco',
    secoes: (ctx) => ({
      discussao: {
        sintese:
          'Adolescente com desatenção, queda no rendimento escolar e conflitos na rotina doméstica após mudança de escola.',
        consensos:
          'Fortalecer articulação entre UBS Santa Esperança, escola e família, iniciando PTS compartilhado com retaguarda do CAPS i Norte.',
      },
      apoio: {
        acoes: 'Discussão de estratégias de escuta de adolescentes e mediação com a escola na APS.',
        tiposDeAcao: ['DISCUSSAO_DE_CASO_FORMATIVA'],
        outroTipo: '',
        materiais: [],
      },
      encaminhamentos: {
        itens: [
          {
            responsavel: 'APS',
            acao: 'Consultas mensais na eSF Jacarandá e contato com a coordenação pedagógica da escola para acompanhar a frequência.',
            prazo: hoje(ctx, -10),
          },
          {
            responsavel: 'COMPARTILHADA',
            acao: 'Atendimento conjunto com a mãe e o adolescente para concluir o PTS e organizar a rotina de estudos.',
            prazo: hoje(ctx, -20),
          },
        ],
        compartilhadoComUsuario: 'SIM',
        validacao: { usuario: true, familia: true, outro: null },
      },
      participacao: {
        participou: 'SIM',
        formas: ['SINCRONA'],
        contribuicoes: 'Relatou dificuldade de concentração na nova escola e concordou em participar das consultas.',
        pactuacao: 'SIM',
        observacoes: 'Mãe concordou em manter diálogo regular com a eSF e a escola.',
      },
      proximosPassos: {
        texto: 'Finalizar o PTS e revisar a evolução escolar em 45 dias.',
      },
      encerramento: {
        construirPts: 'SIM',
        novoMatriciamento: 'A_DEFINIR',
      },
    }),
    textoGeralAta:
      'Reunião presencial realizada no CAPS i Norte com a eSF Jacarandá. Discutido o Caso J.P.A. com encaminhamentos pactuados junto à família e à escola.',
  },
]

function instanteEmBrasilia(data: string, hora: string): string {
  return new Date(`${data}T${hora}:00-03:00`).toISOString()
}

function evoluirSituacao(acoes: AcaoNaSituacao[], reuniaoId: string): SituacaoDoCaso {
  let atual: SituacaoDoCaso | null = null
  for (const acao of acoes) {
    const proxima = transicionarSituacao(atual, acao)
    if (!proxima.ok) throw new Error(`Dados de demonstração (${reuniaoId}): ${proxima.erro.mensagem}`)
    atual = proxima.dados
  }
  return atual!
}

function carregarReuniaoRealizada(ctx: Contexto, demo: ReuniaoRealizadaDemo): void {
  const dataDaReuniao = hoje(ctx, demo.realizadaDiasAtras)
  const dia = {
    equipeId: demo.equipeId,
    modalidade: 'PRESENCIAL' as const,
    data: dataDaReuniao,
    inicio: demo.inicio,
    local: demo.local,
    composicao: demo.composicao,
  }
  const dadosCaso = {
    horario: demo.inicio,
    duracaoEmMinutos: demo.duracaoEmMinutos,
    participantes: demo.participantes,
    objetivos: demo.objetivos,
  }
  const emAgendamento = diasAtras(ctx, demo.agendadaDiasAtras)
  const errosAgendamento = {
    ...errosDaReuniao({ ...ctx, relogio: () => new Date(emAgendamento) }, dia.equipeId, dia),
    ...errosDoCasoNaReuniao(dia, dadosCaso),
  }
  if (Object.keys(errosAgendamento).length > 0) {
    throw new Error(`Dados de demonstração (${demo.reuniaoId}): ${JSON.stringify(errosAgendamento)}`)
  }

  const inicioReal = instanteEmBrasilia(dataDaReuniao, demo.inicioRealHora)
  const inicioCaso = instanteEmBrasilia(dataDaReuniao, demo.inicioCasoHora)
  const fimCaso = instanteEmBrasilia(dataDaReuniao, demo.fimCasoHora)
  const fimReal = instanteEmBrasilia(dataDaReuniao, demo.fimRealHora)

  const passos: { acao: AcaoDaReuniao; em: string; contaId: string; casoId?: string }[] = [
    { acao: 'AGENDAR_COM_CASO', em: emAgendamento, contaId: demo.profissionalDeReferenciaId, casoId: demo.casoId },
    { acao: 'INICIAR', em: inicioReal, contaId: demo.profissionalDeReferenciaId },
    { acao: 'ABRIR_CASO', em: inicioCaso, contaId: demo.profissionalDeReferenciaId, casoId: demo.casoId },
    { acao: 'ENCERRAR_CASO', em: fimCaso, contaId: demo.registroAlteradoPor, casoId: demo.casoId },
    { acao: 'ENCERRAR', em: fimReal, contaId: demo.profissionalDeReferenciaId },
  ]
  const historico: EventoDaReuniao[] = []
  for (const passo of passos) {
    const de = historico.at(-1)?.para ?? null
    const transicao = transicionarReuniao(de, passo.acao)
    if (!transicao.ok) throw new Error(`Dados de demonstração (${demo.reuniaoId}): ${transicao.erro.mensagem}`)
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
    id: demo.reuniaoId,
    ...dia,
    estado: historico[historico.length - 1].para,
    inicioReal,
    fimReal,
    casos: [
      {
        casoId: demo.casoId,
        ...dadosCaso,
        situacao: evoluirSituacao(['AGENDAR_COM_CASO', 'ABRIR_CASO', 'ENCERRAR_CASO'], demo.reuniaoId),
        inicioReal: inicioCaso,
        fimReal: fimCaso,
        incluidoEm: emAgendamento,
        incluidoPor: demo.profissionalDeReferenciaId,
      },
    ],
    historico,
    criadoEm: emAgendamento,
    criadoPor: demo.profissionalDeReferenciaId,
    alteradoEm: fimReal,
    alteradoPor: demo.profissionalDeReferenciaId,
  }
  reunioes.gravar(ctx, reuniao)

  const secoes = demo.secoes(ctx)
  const errosReg = { ...errosDoRegistro(secoes, dataDaReuniao), ...pendenciasDoRegistro(secoes) }
  if (Object.keys(errosReg).length > 0) {
    throw new Error(`Dados de demonstração do Registro (${demo.casoId}): ${JSON.stringify(errosReg)}`)
  }
  registros.gravar(ctx, {
    id: demo.casoId,
    casoId: demo.casoId,
    reuniaoId: demo.reuniaoId,
    ...secoes,
    criadoEm: inicioCaso,
    criadoPor: demo.registroCriadoPor,
    alteradoEm: fimCaso,
    alteradoPor: demo.registroAlteradoPor,
  })

  const presentes = [demo.profissionalDeReferenciaId, ...demo.composicao]
  const errosAta = { ...errosDaAta(presentes, demo.textoGeralAta, presentes), ...pendenciasDaAta(presentes, demo.textoGeralAta) }
  if (Object.keys(errosAta).length > 0) {
    throw new Error(`Dados de demonstração da Ata (${demo.reuniaoId}): ${JSON.stringify(errosAta)}`)
  }
  atas.gravar(ctx, {
    id: demo.reuniaoId,
    reuniaoId: demo.reuniaoId,
    presentes,
    textoGeral: demo.textoGeralAta,
    criadoEm: fimCaso,
    criadoPor: demo.profissionalDeReferenciaId,
    alteradoEm: fimReal,
    alteradoPor: demo.profissionalDeReferenciaId,
  })
}

export function carregarDadosDemoDaConclusao(ctx: Contexto): void {
  for (const demo of REUNIOES_REALIZADAS) carregarReuniaoRealizada(ctx, demo)
}
