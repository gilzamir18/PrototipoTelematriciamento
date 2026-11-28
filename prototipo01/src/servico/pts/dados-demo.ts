import { diasAtras, type Contexto } from '../nucleo/contexto'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { projetosTerapeuticos, type CamposDoPts, type SituacaoDoPts } from './repositorio'
import { errosDoPtsDefinitivo, errosDoRascunhoDoPts } from './validacao'

/**
 * Dados de demonstração do PTS (US 23, 131–133, 137, 145):
 * - `caso-discutido-claudia` (`EM_ACOMPANHAMENTO`, UBS Santa Esperança → CAPS Geral Norte):
 *   PTS definitivo e ainda editável, iniciado pela UBS e atualizado pela Equipe — completa a US 145
 *   ("uma Reunião realizada com Ata, um Caso com PTS e um Caso não discutido que voltou à Análise");
 * - `caso-acompanhamento-joao` (`EM_ACOMPANHAMENTO`, UBS Santa Esperança → CAPS i Norte):
 *   PTS em rascunho (dois campos preenchidos), editável pela UBS ou pela Equipe do CAPS i Norte;
 * - `caso-concluido-raimunda` (`CONCLUIDO`, UBS Santa Esperança → CAPS Geral Norte):
 *   PTS definitivo e só para leitura (US 137).
 */
interface PtsDemo {
  casoId: string
  situacao: SituacaoDoPts
  criadoDiasAtras: number
  criadoPor: string
  alteradoDiasAtras: number
  alteradoPor: string
  campos: CamposDoPts
}

const PTS_DEMO: PtsDemo[] = [
  {
    casoId: 'caso-discutido-claudia',
    situacao: 'DEFINITIVO',
    criadoDiasAtras: 2,
    criadoPor: 'conta-juliana-souza',
    alteradoDiasAtras: 1,
    alteradoPor: 'conta-ana-lima',
    campos: {
      diagnostico:
        'Episódio depressivo moderado associado à perda do emprego e à sobrecarga prolongada no cuidado da mãe idosa acamada, com impacto no sono e isolamento social.',
      objetivosDoCuidado:
        'Aliviar sintomas depressivos, reorganizar a rotina familiar de cuidado da mãe e retomar vínculos comunitários no território.',
      metasEAcoes:
        '1) Consultas quinzenais de enfermagem e medicina na UBS Santa Esperança; 2) Visita domiciliar compartilhada com a família em 15 dias para pactuar revezamento com a irmã; 3) Inserção no grupo de mulheres do CRAS do território em até 30 dias.',
      responsabilidades:
        'APS (eSF Ipê): consultas quinzenais, busca ativa pela ACS e contato com o CRAS. CAPS Geral Norte: apoio matricial e participação na visita conjunta. Usuária e irmã: participação nos atendimentos e revezamento em dois turnos da semana.',
      avaliacaoERevisao:
        'Reavaliação conjunta pela eSF e Equipe do CAPS em 30 dias, observando padrão de sono, adesão ao grupo do CRAS e redução da sobrecarga relatada.',
    },
  },
  {
    casoId: 'caso-acompanhamento-joao',
    situacao: 'RASCUNHO',
    criadoDiasAtras: 4,
    criadoPor: 'conta-renato-farias',
    alteradoDiasAtras: 4,
    alteradoPor: 'conta-renato-farias',
    campos: {
      diagnostico:
        'Adolescente com desatenção, queda no rendimento escolar e faltas frequentes, com conflitos na rotina doméstica.',
      objetivosDoCuidado:
        'Fortalecer o vínculo com a escola e a família e acompanhar o desenvolvimento emocional do adolescente na APS com suporte do CAPS i.',
      metasEAcoes: '',
      responsabilidades: '',
      avaliacaoERevisao: '',
    },
  },
  {
    casoId: 'caso-concluido-raimunda',
    situacao: 'DEFINITIVO',
    criadoDiasAtras: 105,
    criadoPor: 'conta-juliana-souza',
    alteradoDiasAtras: 90,
    alteradoPor: 'conta-carlos-gomes',
    campos: {
      diagnostico:
        'Insônia crônica com uso prolongado de benzodiazepínico há quatro anos, sem sinais de gravidade psiquiátrica aguda e com bom vínculo com a eSF Ipê.',
      objetivosDoCuidado:
        'Realizar retirada gradual e segura do benzodiazepínico e consolidar práticas de higiene do sono e convivência comunitária.',
      metasEAcoes:
        'Redução escalonada da dose a cada duas semanas com acompanhamento médico na UBS, orientações de higiene do sono pela enfermagem e participação no grupo de idosas do bairro.',
      responsabilidades:
        'APS (eSF Ipê): acompanhamento quinzenal e ajuste da prescrição. CAPS Geral Norte: retaguarda técnica em caso de abstinência. Usuária e família: registro diário do sono e comparecimento às consultas.',
      avaliacaoERevisao:
        'Revisão mensal pela eSF durante 90 dias; alta do matriciamento condicionada à suspensão do benzodiazepínico e melhora sustentada do sono.',
    },
  },
]

function carregarPts(ctx: Contexto, item: PtsDemo) {
  const erros = item.situacao === 'DEFINITIVO' ? errosDoPtsDefinitivo(item.campos) : errosDoRascunhoDoPts(item.campos)
  if (Object.keys(erros).length > 0) {
    throw new Error(`Dados de demonstração do PTS (${item.casoId}): ${JSON.stringify(erros)}`)
  }
  projetosTerapeuticos.gravar(ctx, {
    id: item.casoId,
    casoId: item.casoId,
    situacao: item.situacao,
    ...item.campos,
    criadoEm: diasAtras(ctx, item.criadoDiasAtras),
    criadoPor: item.criadoPor,
    alteradoEm: diasAtras(ctx, item.alteradoDiasAtras),
    alteradoPor: item.alteradoPor,
  })
}

export const dadosDemo = definirDadosDemo({
  ordem: 82,
  versao: 1,
  carregar(ctx) {
    for (const item of PTS_DEMO) carregarPts(ctx, item)
  },
})
