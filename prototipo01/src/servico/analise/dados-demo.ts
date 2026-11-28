import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { completarSolicitacao } from '../caso/etapas'
import type { EventoDoCaso, Identificacao, Solicitacao } from '../caso/repositorio'
import { casos, type Caso, type ClassificacaoDaEquipe } from '../caso/repositorio'

/**
 * Casos da UBS Centro enviados ao CAPS Geral Norte, para a "Gestão do matriciamento" (pág. 18):
 * - dois recebidos, ainda não abertos pela Equipe (`caso-recebido-<usuário>`), além do
 *   `caso-enviado-raimunda` da área `caso`;
 * - dois em análise (`caso-em-analise-<usuário>`), abertos por alguém da Equipe; o da Fátima tem a
 *   Classificação da Equipe (Média) diferente da Classificação de risco da UBS (Baixo);
 * - a pergunta do pedido de informações do `caso-aguardando-francisca` da área `caso`.
 *
 * Também completa a Devolução do `caso-devolvido-maria` (área `caso`): as orientações que a Profissional
 * de Referência do CAPS AD Norte deixou à UBS Santa Esperança, com quem e quando, tirados do histórico.
 *
 * Os protocolos (`0146` a `0149`) ficam abaixo dos da área `caso` (`0150` a `0157`), para o próximo Envio
 * continuar recebendo o `0158`; a ordem deles não segue a data do Envio (os números são ilustrativos). Os Envios
 * ficam todos antes do dia corrente, para o primeiro Envio do ano novo receber o `0001`.
 */
interface CasoDeDemonstracao {
  id: string
  contaId: string
  esfId: string
  usuarioSusId: string
  classificacaoDeRisco: Identificacao['classificacaoDeRisco']
  naturezaDoApoio: Identificacao['naturezaDoApoio']
  motivo: string
  /** Dias atrás: criação e Envio. */
  criadoHa: number
  enviadoHa: number
  sequencial: number
  /** Só nos Casos em análise: quem da Equipe abriu, há quantos dias, e a classificação dela. */
  analise?: { contaId: string; abertoHa: number; classificacao?: { grau: ClassificacaoDaEquipe; contaId: string } }
  etapas: (ctx: Contexto) => Omit<Solicitacao, 'identificacao'>
}

const EQUIPE = 'equipe-caps-geral-norte'

const CASOS: CasoDeDemonstracao[] = [
  {
    id: 'caso-recebido-ana-paiva',
    contaId: 'conta-fabio-nogueira',
    esfId: 'esf-buriti',
    usuarioSusId: 'usuario-ana-paiva',
    classificacaoDeRisco: 'ALTO',
    naturezaDoApoio: ['TECNICO_PEDAGOGICO', 'ASSISTENCIAL'],
    motivo:
      'Usuária com intensificação de sintomas ansiosos, episódios de isolamento, uso irregular de medicação e dificuldades no trabalho.',
    criadoHa: 1,
    enviadoHa: 0.75,
    sequencial: 149,
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 42 anos, auxiliar administrativa, afastada do trabalho há 3 semanas.',
        familia: 'Mora com a mãe; o irmão mora perto, mas visita pouco.',
        ambiente: 'Apartamento alugado no centro; pouco contato com vizinhos.',
        problemaNasPalavrasDaPessoa: '"Tenho medo de sair de casa e de passar mal no ônibus."',
        problemaNaVisaoFamiliar: 'A mãe diz que ela "não é mais a mesma" e passa o dia no quarto.',
        problemaNaOpiniaoDaEsf: 'Transtorno de ansiedade com agorafobia; adesão irregular à sertralina.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 240),
        fatorDesencadeante: 'Assalto no ônibus a caminho do trabalho.',
        manifestacoesSintomaticas: 'Crises de ansiedade, insônia, evitação de sair de casa e choro frequente.',
        evolucao: 'Duas crises recentes com procura por atendimento de urgência.',
        intervencoesRealizadas: 'Acompanhamento na UBS há 8 meses; sertralina; atendimentos psicológicos na eMulti.',
        compartilhamento: 'Discutido na reunião da eSF; ainda não discutido com o CAPS.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Mora com a mãe (68 anos); um irmão casado no mesmo bairro.',
        redeDeApoio: 'Rede de apoio limitada: a mãe e uma amiga do antigo trabalho.',
        condicoesDoTerritorio: 'Área central com comércio; relato de insegurança à noite.',
        fatoresDeProtecaoERisco: 'Proteção: vínculo com a enfermeira. Risco: vínculos fragilizados e insegurança no território.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe percebe piora do quadro e insegurança sobre o manejo das crises.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'CONSTRUCAO_DO_PTS', 'MANEJO_DE_CRISE'],
        outraNecessidade: '',
        objetivos: 'Revisar o diagnóstico e o plano terapêutico, e orientar a equipe sobre o acompanhamento compartilhado.',
        impactos: 'Visitas domiciliares semanais da ACS.',
        sintese:
          'Solicita apoio para qualificação do cuidado, revisão do manejo clínico e construção conjunta do PTS, com definição de seguimento compartilhado.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-recebido-mirela',
    contaId: 'conta-luana-prado',
    esfId: 'esf-aroeira',
    usuarioSusId: 'usuario-mirela-sales',
    classificacaoDeRisco: 'MEDIO',
    naturezaDoApoio: ['ASSISTENCIAL'],
    motivo: 'Usuária de 28 anos no pós-parto, com tristeza persistente e dificuldade de cuidar do bebê.',
    criadoHa: 2,
    enviadoHa: 0.8,
    sequencial: 148,
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 28 anos, primeiro filho há 3 meses, em licença-maternidade.',
        familia: 'Mora com o companheiro, que trabalha à noite.',
        ambiente: 'Casa cedida pela sogra, no mesmo terreno.',
        problemaNasPalavrasDaPessoa: '"Eu choro o dia todo e acho que não sou boa mãe."',
        problemaNaVisaoFamiliar: 'O companheiro acha que é cansaço; a sogra se preocupa com o bebê.',
        problemaNaOpiniaoDaEsf: 'Hipótese de depressão pós-parto; precisa de avaliação compartilhada.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 80),
        fatorDesencadeante: 'Parto difícil e pouco apoio nas primeiras semanas.',
        manifestacoesSintomaticas: 'Tristeza, choro, insônia mesmo com o bebê dormindo e perda de apetite.',
        evolucao: 'Piora no último mês; faltou à consulta de puericultura.',
        intervencoesRealizadas: 'Escuta pela enfermeira e visita da ACS.',
        compartilhamento: 'Discutido com a eMulti.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Companheiro (31 anos) e o bebê; a sogra no mesmo terreno.',
        redeDeApoio: 'Sogra, ACS e o grupo de gestantes da UBS.',
        condicoesDoTerritorio: 'Bairro com saneamento e creche próxima.',
        fatoresDeProtecaoERisco: '',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe tem dúvidas sobre o início de medicação durante a amamentação.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'PLANO_DE_CUIDADO'],
        outraNecessidade: '',
        objetivos: 'Definir a conduta e o plano de cuidado compartilhado.',
        impactos: '',
        sintese: 'Puérpera com sinais depressivos; foco na conduta durante a amamentação e no apoio familiar.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'PARCIALMENTE', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-em-analise-fatima',
    contaId: 'conta-luana-prado',
    esfId: 'esf-aroeira',
    usuarioSusId: 'usuario-fatima-cordeiro',
    classificacaoDeRisco: 'BAIXO',
    naturezaDoApoio: ['TECNICO_PEDAGOGICO'],
    motivo: 'Usuária com uso diário de benzodiazepínico há anos; a equipe pede orientação para o desmame.',
    criadoHa: 4,
    enviadoHa: 2,
    sequencial: 147,
    analise: { contaId: 'conta-ana-lima', abertoHa: 1, classificacao: { grau: 'MEDIA', contaId: 'conta-carlos-gomes' } },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 34 anos, comerciante, usa clonazepam todas as noites há 6 anos.',
        familia: 'Casada, dois filhos pequenos.',
        ambiente: 'Casa própria; trabalha no comércio da família.',
        problemaNasPalavrasDaPessoa: '"Sem o remédio eu não durmo."',
        problemaNaVisaoFamiliar: 'O marido acha que ela depende do remédio.',
        problemaNaOpiniaoDaEsf: 'Uso prolongado de benzodiazepínico sem reavaliação.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 2190),
        fatorDesencadeante: 'Insônia depois do nascimento do primeiro filho.',
        manifestacoesSintomaticas: 'Insônia e ansiedade quando tenta parar o remédio.',
        evolucao: 'Estável, mas com aumento da dose por conta própria.',
        intervencoesRealizadas: 'Renovação de receitas e orientações de higiene do sono.',
        compartilhamento: 'Ainda não compartilhado.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Marido (36 anos) e dois filhos (4 e 7 anos).',
        redeDeApoio: 'Família extensa no bairro e a igreja.',
        condicoesDoTerritorio: 'Bairro residencial tranquilo.',
        fatoresDeProtecaoERisco: '',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe quer aprender a conduzir o desmame com segurança.',
        necessidadesDeApoio: ['ORIENTACOES_TECNICO_PEDAGOGICAS'],
        outraNecessidade: '',
        objetivos: 'Qualificar a equipe para o desmame de benzodiazepínicos.',
        impactos: '',
        sintese: 'Uso prolongado de clonazepam; foco em um protocolo de desmame na APS.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'NAO', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-em-analise-jose',
    contaId: 'conta-fabio-nogueira',
    esfId: 'esf-buriti',
    usuarioSusId: 'usuario-jose-oliveira',
    classificacaoDeRisco: 'MEDIO',
    naturezaDoApoio: ['ASSISTENCIAL'],
    motivo: 'Usuário de 56 anos com ideias de desvalia após a aposentadoria por invalidez.',
    criadoHa: 6,
    enviadoHa: 4,
    sequencial: 146,
    analise: { contaId: 'conta-carlos-gomes', abertoHa: 2.5 },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Homem de 56 anos, ex-pedreiro, aposentado por invalidez após acidente de trabalho.',
        familia: 'Mora com a esposa; os filhos moram em outra cidade.',
        ambiente: 'Casa própria, com escadas que ele já não consegue subir.',
        problemaNasPalavrasDaPessoa: '"Virei um peso para a minha mulher."',
        problemaNaVisaoFamiliar: 'A esposa diz que ele não sai mais da cadeira.',
        problemaNaOpiniaoDaEsf: 'Quadro depressivo associado à dor crônica e à perda do trabalho.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 365),
        fatorDesencadeante: 'Acidente de trabalho e aposentadoria.',
        manifestacoesSintomaticas: 'Tristeza, isolamento, dor crônica e fala de desvalia.',
        evolucao: 'Piora gradual, sem ideação suicida relatada.',
        intervencoesRealizadas: 'Analgésicos, fisioterapia e consultas médicas.',
        compartilhamento: 'Discutido com a fisioterapeuta da eMulti.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Esposa (54 anos); dois filhos adultos em outra cidade.',
        redeDeApoio: 'Esposa e vizinhos.',
        condicoesDoTerritorio: 'Rua íngreme, sem calçada, que dificulta sair de casa.',
        fatoresDeProtecaoERisco: 'Risco: isolamento e dor crônica.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe quer apoio para o manejo da depressão com dor crônica.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'ARTICULACAO_COM_A_RAPS'],
        outraNecessidade: '',
        objetivos: 'Definir a conduta e articular o cuidado com a RAPS.',
        impactos: '',
        sintese: 'Homem com depressão e dor crônica após aposentadoria; foco na conduta e na rede.',
      },
      participacao: { participacaoDaPessoa: 'PARCIALMENTE', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
    }),
  },
]

function carregar(ctx: Contexto, dados: CasoDeDemonstracao) {
  const criadoEm = diasAtras(ctx, dados.criadoHa)
  const enviadoEm = diasAtras(ctx, dados.enviadoHa)
  const historico: EventoDoCaso[] = [
    { acao: 'CRIAR_SOLICITACAO', de: null, para: 'RASCUNHO', contaId: dados.contaId, em: criadoEm },
    { acao: 'ENVIAR', de: 'RASCUNHO', para: 'ENVIADO', contaId: dados.contaId, em: enviadoEm },
  ]
  if (dados.analise) {
    historico.push({
      acao: 'ABRIR_PELA_EQUIPE',
      de: 'ENVIADO',
      para: 'EM_ANALISE',
      contaId: dados.analise.contaId,
      em: diasAtras(ctx, dados.analise.abertoHa),
    })
  }
  const classificacao = dados.analise?.classificacao
  const ultimo = historico[historico.length - 1]
  const caso: Caso = {
    id: dados.id,
    estado: dados.analise ? 'EM_ANALISE' : 'ENVIADO',
    motivoDaConclusao: null,
    ubsId: 'ubs-centro',
    protocolo: `MAT-${hoje(ctx, dados.enviadoHa).slice(0, 4)}-${String(dados.sequencial).padStart(4, '0')}`,
    solicitacao: completarSolicitacao({
      identificacao: {
        esfId: dados.esfId,
        dataDaSolicitacao: hoje(ctx, dados.criadoHa),
        usuarioSusId: dados.usuarioSusId,
        equipeId: EQUIPE,
        classificacaoDeRisco: dados.classificacaoDeRisco,
        naturezaDoApoio: dados.naturezaDoApoio,
        motivo: dados.motivo,
      },
      ...dados.etapas(ctx),
    }),
    classificacaoDaEquipe: classificacao?.grau ?? null,
    historico,
    criadoEm,
    criadoPor: dados.contaId,
    alteradoEm: classificacao ? diasAtras(ctx, dados.analise!.abertoHa - 0.1) : ultimo.em,
    alteradoPor: classificacao?.contaId ?? ultimo.contaId,
  }
  casos.gravar(ctx, caso)
}

/**
 * Pergunta do pedido de informações em aberto de cada Caso AGUARDANDO_INFORMACOES da área `caso`
 * (pág. 10, "Aguardando sua resposta"). Quem perguntou e quando saem do histórico do Caso.
 */
const PERGUNTAS: Record<string, string> = {
  'caso-aguardando-francisca':
    'Para diferenciar demência de depressão, precisamos do resultado do rastreio cognitivo (instrumento e pontuação) e dos exames de B12, TSH e VDRL. Ela usa algum medicamento para dormir ou para o humor?',
}

function completarPedidosDeInformacoes(ctx: Contexto) {
  for (const [casoId, pergunta] of Object.entries(PERGUNTAS)) {
    const caso = casos.obter(ctx, casoId)
    const pedido = caso?.historico.findLast((evento) => evento.acao === 'SOLICITAR_INFORMACOES')
    if (!caso || caso.estado !== 'AGUARDANDO_INFORMACOES' || !pedido) {
      throw new Error(`Dados de demonstração da Análise: ${casoId} não aguarda resposta da UBS.`)
    }
    casos.gravar(ctx, {
      ...caso,
      pedidosDeInformacoes: [{ pergunta, perguntadoPor: pedido.contaId, perguntadoEm: pedido.em, resposta: null }],
    })
  }
}

/** Orientações dos Casos devolvidos da área `caso`; quem devolveu e quando vêm do histórico do Caso. */
const DEVOLUCOES: { casoId: string; orientacoes: string }[] = [
  {
    casoId: 'caso-devolvido-maria',
    orientacoes:
      'A eSF pode conduzir o Caso. Use o AUDIT-C nas consultas de rotina para rastrear o uso de álcool e faça a ' +
      'intervenção breve: devolva o resultado sem julgamento, combine uma meta com a usuária e reavalie em 30 dias. ' +
      'Envolva a mãe no cuidado dos netos e ofereça o grupo de apoio da UBS. Se surgirem sinais de dependência, ' +
      'abstinência ou risco, envie uma nova Solicitação ao CAPS AD.',
  },
]

function completarDevolucao(ctx: Contexto, { casoId, orientacoes }: (typeof DEVOLUCOES)[number]) {
  const caso = casos.obter(ctx, casoId)
  const devolucao = caso?.historico.find((evento) => evento.acao === 'DEVOLVER')
  if (!caso || !devolucao) throw new Error(`Dados de demonstração da Análise: ${casoId} não foi devolvido.`)
  casos.gravar(ctx, { ...caso, devolucao: { orientacoes, contaId: devolucao.contaId, em: devolucao.em } })
}

export const dadosDemo = definirDadosDemo({
  ordem: 60,
  versao: 3,
  carregar(ctx) {
    for (const dados of CASOS) carregar(ctx, dados)
    for (const devolucao of DEVOLUCOES) completarDevolucao(ctx, devolucao)
    completarPedidosDeInformacoes(ctx)
  },
})
