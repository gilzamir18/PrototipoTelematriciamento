import { completarSolicitacao } from '../caso/etapas'
import { transicionar, type AcaoDoCaso } from '../caso/maquina-de-estados'
import { casos, type EventoDoCaso, type Identificacao, type Solicitacao } from '../caso/repositorio'
import { diasAtras, type Contexto } from '../nucleo/contexto'
import { hoje } from '../nucleo/datas'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { usuariosSus } from '../usuario-sus/repositorio'

/**
 * Casos da Região Sul, para a consulta do Coordenador da RAPS (US 23, 24) mostrar Casos de mais de
 * uma Região, UBS e Equipe de matriciamento:
 * - UBS Terrenos Novos → CAPS Geral Sul, em análise (`caso-em-analise-helio`);
 * - UBS Terrenos Novos → CAPS i Sul, em análise (`caso-em-analise-pedro`);
 * - UBS Sinhá Saboia → CAPS AD Sul, enviado e ainda não aberto (`caso-enviado-rosa`).
 *
 * Os protocolos (`0141` a `0143`) ficam abaixo dos das outras áreas, para o próximo Envio continuar
 * recebendo o `0158`. Os Usuários do SUS daqui têm identificadores abaixo de `US-000101`, para o
 * próximo cadastro continuar recebendo o identificador seguinte ao maior. O histórico passa pela
 * máquina de estados, ação por ação.
 */
const USUARIOS: [id: string, nome: string, nascimento: string, municipio: string, identificador: string][] = [
  ['usuario-helio-matos', 'Hélio Matos Freire', '1964-03-17', 'Maranguape', 'US-000091'],
  ['usuario-pedro-nunes', 'Pedro Henrique Nunes', '2014-10-05', 'Maranguape', 'US-000092'],
  ['usuario-rosa-brandao', 'Rosa Brandão Lima', '1979-06-28', 'Pacatuba', 'US-000093'],
]

interface CasoDaRegiaoSul {
  id: string
  ubsId: string
  contaId: string
  identificacao: Omit<Identificacao, 'dataDaSolicitacao'>
  criadoHa: number
  envio: { dias: number; sequencial: number }
  /** Quem da Equipe abriu o Caso, e há quantos dias. */
  abertura?: { contaId: string; dias: number }
  etapas: (ctx: Contexto) => Omit<Solicitacao, 'identificacao'>
}

const CASOS: CasoDaRegiaoSul[] = [
  {
    id: 'caso-em-analise-helio',
    ubsId: 'ubs-terrenos-novos',
    contaId: 'conta-camila-teixeira',
    identificacao: {
      esfId: 'esf-cajueiro',
      usuarioSusId: 'usuario-helio-matos',
      equipeId: 'equipe-caps-geral-sul',
      classificacaoDeRisco: 'ALTO',
      naturezaDoApoio: ['ASSISTENCIAL'],
      motivo: 'Usuário de 62 anos com ideação de morte após a perda da esposa, isolamento e recusa em sair de casa.',
    },
    criadoHa: 6,
    envio: { dias: 5, sequencial: 143 },
    abertura: { contaId: 'conta-beatriz-monteiro', dias: 4 },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Homem de 62 anos, pescador aposentado, viúvo há 4 meses.',
        familia: 'Mora sozinho; a filha mora em outro bairro e o visita aos domingos.',
        ambiente: 'Casa própria perto da lagoa; vizinhos antigos.',
        problemaNasPalavrasDaPessoa: '"Não vejo mais sentido em nada depois que ela se foi."',
        problemaNaVisaoFamiliar: 'A filha teme que ele "faça uma besteira" e quer levá-lo para morar com ela.',
        problemaNaOpiniaoDaEsf: 'Luto complicado com sintomas depressivos graves e ideação de morte.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 120),
        fatorDesencadeante: 'Morte da esposa após longa doença.',
        manifestacoesSintomaticas: 'Tristeza intensa, insônia, perda de peso e fala de morte.',
        evolucao: 'Piora no último mês; deixou de ir à colônia de pescadores.',
        intervencoesRealizadas: 'Consultas médicas, visitas da ACS e escuta pela enfermeira.',
        compartilhamento: 'Discutido na reunião da eSF.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Viúvo; uma filha (35 anos) e dois netos.',
        redeDeApoio: 'Filha, vizinhos e a colônia de pescadores.',
        condicoesDoTerritorio: 'Bairro litorâneo com poucos serviços e transporte escasso.',
        fatoresDeProtecaoERisco: 'Proteção: vínculo com a filha. Risco: mora sozinho e tem acesso a medicamentos.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe se sente insegura para avaliar o risco e manejar a ideação de morte.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'MANEJO_DE_CRISE'],
        outraNecessidade: '',
        objetivos: 'Avaliar o risco em conjunto e definir o plano de cuidado e de proteção.',
        impactos: 'Visitas da ACS duas vezes por semana.',
        sintese: 'Luto complicado com ideação de morte em idoso que mora sozinho; foco na avaliação de risco.',
      },
      participacao: { participacaoDaPessoa: 'PARCIALMENTE', participacaoDaFamilia: 'SIM', observacoes: '', confirmacao: true },
    }),
  },
  {
    id: 'caso-em-analise-pedro',
    ubsId: 'ubs-terrenos-novos',
    contaId: 'conta-diego-araujo',
    identificacao: {
      esfId: 'esf-mangueira',
      usuarioSusId: 'usuario-pedro-nunes',
      equipeId: 'equipe-caps-i-sul',
      classificacaoDeRisco: 'MEDIO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO', 'ASSISTENCIAL'],
      motivo: 'Criança de 12 anos com agressividade na escola e episódios de automutilação relatados pela mãe.',
    },
    criadoHa: 9,
    envio: { dias: 8, sequencial: 142 },
    abertura: { contaId: 'conta-livia-moraes', dias: 7 },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Menino de 12 anos, 6º ano do ensino fundamental.',
        familia: 'Mora com a mãe e a avó; o pai está preso.',
        ambiente: 'Casa alugada; a escola fica a duas quadras.',
        problemaNasPalavrasDaPessoa: '"Ninguém me entende, todo mundo briga comigo."',
        problemaNaVisaoFamiliar: 'A mãe acha que ele "ficou revoltado" depois da prisão do pai.',
        problemaNaOpiniaoDaEsf: 'Sofrimento psíquico com automutilação; precisa de avaliação do CAPS i.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 180),
        fatorDesencadeante: 'Prisão do pai.',
        manifestacoesSintomaticas: 'Agressividade, queda no rendimento escolar e cortes nos braços.',
        evolucao: 'A escola chamou a mãe três vezes no último mês.',
        intervencoesRealizadas: 'Consulta de puericultura e conversa com a escola pelo PSE.',
        compartilhamento: 'Discutido com a escola e com o Conselho Tutelar.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Mãe (34 anos), avó materna (60 anos) e uma irmã de 5 anos.',
        redeDeApoio: 'Avó, escola e o projeto de futebol do bairro.',
        condicoesDoTerritorio: 'Território com violência e tráfico perto da escola.',
        fatoresDeProtecaoERisco: 'Proteção: avó e futebol. Risco: violência no território e automutilação.',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe quer apoio para o manejo da automutilação e para articular com a escola.',
        necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'ARTICULACAO_COM_A_RAPS'],
        outraNecessidade: '',
        objetivos: 'Definir o cuidado compartilhado com o CAPS i e a escola.',
        impactos: '',
        sintese: 'Criança com automutilação e agressividade após a prisão do pai; foco no cuidado com a escola.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'SIM', observacoes: 'A mãe e a avó vêm juntas.', confirmacao: true },
    }),
  },
  {
    id: 'caso-enviado-rosa',
    ubsId: 'ubs-sinha-saboia',
    contaId: 'conta-patricia-lopes',
    identificacao: {
      esfId: 'esf-pequi',
      usuarioSusId: 'usuario-rosa-brandao',
      equipeId: 'equipe-caps-ad-sul',
      classificacaoDeRisco: 'MEDIO',
      naturezaDoApoio: ['TECNICO_PEDAGOGICO'],
      motivo: 'Usuária de 47 anos com uso diário de crack, que pediu ajuda à ACS para parar.',
    },
    criadoHa: 3,
    envio: { dias: 2, sequencial: 141 },
    etapas: (ctx) => ({
      contextualizacao: {
        pessoa: 'Mulher de 47 anos, catadora de recicláveis.',
        familia: 'Mora com o companheiro, que também usa drogas.',
        ambiente: 'Barraco em ocupação perto do lixão.',
        problemaNasPalavrasDaPessoa: '"Quero parar antes que eu perca tudo."',
        problemaNaVisaoFamiliar: 'A irmã diz que ela já tentou parar outras vezes.',
        problemaNaOpiniaoDaEsf: 'Uso nocivo de crack com motivação para mudança; janela de oportunidade.',
      },
      historia: {
        inicioDoProblema: hoje(ctx, 3650),
        fatorDesencadeante: 'Início do uso com o companheiro.',
        manifestacoesSintomaticas: 'Uso diário, emagrecimento e faltas às consultas.',
        evolucao: 'Pediu ajuda pela primeira vez há duas semanas.',
        intervencoesRealizadas: 'Escuta pela ACS e consulta de enfermagem.',
        compartilhamento: 'Ainda não compartilhado.',
      },
      familiaETerritorio: {
        configuracaoFamiliar: 'Companheiro (50 anos); uma irmã em outro bairro.',
        redeDeApoio: 'ACS e a associação de catadores.',
        condicoesDoTerritorio: 'Ocupação sem saneamento.',
        fatoresDeProtecaoERisco: '',
      },
      avaliacao: {
        visaoDaEsf: 'A equipe quer aproveitar o pedido de ajuda e não sabe por onde começar.',
        necessidadesDeApoio: ['ORIENTACOES_TECNICO_PEDAGOGICAS', 'PLANO_DE_CUIDADO'],
        outraNecessidade: '',
        objetivos: 'Orientar a equipe na abordagem de redução de danos.',
        impactos: '',
        sintese: 'Usuária de crack que pediu ajuda; foco na redução de danos e no plano de cuidado.',
      },
      participacao: { participacaoDaPessoa: 'SIM', participacaoDaFamilia: 'NAO', observacoes: '', confirmacao: true },
    }),
  },
]

function carregarCaso(ctx: Contexto, dados: CasoDaRegiaoSul) {
  const passos: { acao: AcaoDoCaso; dias: number; contaId: string }[] = [
    { acao: 'CRIAR_SOLICITACAO', dias: dados.criadoHa, contaId: dados.contaId },
    { acao: 'ENVIAR', dias: dados.envio.dias, contaId: dados.contaId },
    ...(dados.abertura ? [{ acao: 'ABRIR_PELA_EQUIPE' as const, ...dados.abertura }] : []),
  ]
  const historico: EventoDoCaso[] = []
  for (const passo of passos) {
    const de = historico.at(-1)?.para ?? null
    const transicao = transicionar(de, passo.acao)
    if (!transicao.ok) throw new Error(`Dados de demonstração do Caso ${dados.id}: ${transicao.erro.mensagem}`)
    historico.push({ acao: passo.acao, de, para: transicao.dados.para, contaId: passo.contaId, em: diasAtras(ctx, passo.dias) })
  }
  const ultimo = historico[historico.length - 1]
  casos.gravar(ctx, {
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
  })
}

export const dadosDemo = definirDadosDemo({
  ordem: 65,
  versao: 1,
  carregar(ctx) {
    const criadoEm = diasAtras(ctx, 60)
    for (const [id, nome, dataDeNascimento, municipio, identificador] of USUARIOS) {
      usuariosSus.gravar(ctx, {
        id,
        identificador,
        nome,
        dataDeNascimento,
        municipio,
        cpfCns: null,
        criadoEm,
        criadoPor: 'conta-camila-teixeira',
        alteradoEm: criadoEm,
        alteradoPor: 'conta-camila-teixeira',
      })
    }
    for (const dados of CASOS) carregarCaso(ctx, dados)
  },
})
