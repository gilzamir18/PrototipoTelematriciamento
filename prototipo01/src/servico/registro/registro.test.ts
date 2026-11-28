import { describe, expect, it } from 'vitest'
import type { Servico } from '@/servico'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'
import type { SecoesDoRegistro } from './area'

/**
 * Dados de demonstração: Reunião presencial do CAPS Geral Norte, hoje (16/04/2026) às 14h, com
 * Carlos Gomes e Ana Lima, e dois Casos da UBS Santa Esperança: Mateus (eSF Ipê, Juliana Souza, com
 * "Equipe da UBS" marcada) e Lúcia (eSF Jacarandá, Renato Farias).
 */
const REUNIAO = 'reuniao-presencial-mateus'
const MATEUS = 'caso-reuniao-mateus'
const LUCIA = 'caso-reuniao-lucia'

const CARLOS = 'carlos.gomes@exemplo.org'
const ANA = 'ana.lima@exemplo.org'
const TIAGO = 'tiago.rocha@exemplo.org' // fora da composição
const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê
const RENATO = 'renato.farias@exemplo.org' // UBS Santa Esperança, eSF Jacarandá
const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS

/** Um Registro com todas as seções obrigatórias completas. */
const COMPLETO: Partial<SecoesDoRegistro> = {
  discussao: {
    sintese: 'Crises de pânico com idas frequentes à UPA; avaliação conjunta do risco.',
    consensos: 'Iniciar tratamento na APS com apoio do CAPS.',
  },
  encaminhamentos: {
    itens: [
      { responsavel: 'APS', acao: 'Consultas quinzenais com a enfermeira.', prazo: '2026-04-30' },
      { responsavel: 'CAPS', acao: 'Consulta conjunta com a psiquiatra.', prazo: '2026-04-16' },
    ],
    compartilhadoComUsuario: 'SIM',
    validacao: { usuario: true, familia: false, outro: null },
  },
  participacao: {
    participou: 'SIM',
    formas: ['SINCRONA'],
    contribuicoes: 'Quer voltar a trabalhar e aceita o acompanhamento.',
    pactuacao: 'SIM',
    observacoes: '',
  },
  encerramento: { construirPts: 'SIM', novoMatriciamento: 'A_DEFINIR' },
}

function emDiscussao(servico: Servico, casoId = MATEUS) {
  const carlos = entrarComo(servico, CARLOS)
  servico.reuniao.iniciar(carlos, REUNIAO)
  const aberta = servico.reuniao.abrirDiscussao(carlos, { reuniaoId: REUNIAO, casoId })
  if (!aberta.ok) throw new Error(aberta.erro.mensagem)
}

function salvar(servico: Servico, email: string, secoes: Partial<SecoesDoRegistro>, casoId = MATEUS) {
  return servico.registro.salvarRascunho(entrarComo(servico, email), { casoId, secoes })
}

function registro(servico: Servico, email = CARLOS, casoId = MATEUS) {
  const resultado = servico.registro.registroDoCaso(entrarComo(servico, email), casoId)
  if (!resultado.ok) throw new Error(resultado.erro.mensagem)
  return resultado.dados
}

function encerrar(servico: Servico, email = CARLOS, casoId = MATEUS) {
  return servico.reuniao.encerrarCaso(entrarComo(servico, email), { reuniaoId: REUNIAO, casoId })
}

describe('Registro do encontro do Caso em discussão (US 112, 120)', () => {
  it('não existe antes de a discussão do Caso ser aberta', () => {
    const servico = criarServicoDeTeste()

    expect(registro(servico)).toBeNull()
    expect(salvar(servico, CARLOS, { proximosPassos: { texto: 'Rever em 30 dias.' } })).toMatchObject({
      ok: false,
      erro: { codigo: 'REGISTRO_SO_PARA_LEITURA' },
    })
  })

  it('aberta a discussão, começa vazio, editável, com as seis seções e nenhuma concluída', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    const vazio = registro(servico)

    expect(vazio).toMatchObject({
      casoId: MATEUS,
      reuniaoId: REUNIAO,
      dataDaReuniao: '2026-04-16',
      situacaoDoCaso: 'EM_DISCUSSAO',
      editavel: true,
      ultimaAlteracao: null,
      secoes: { discussao: { sintese: '', consensos: '' }, encaminhamentos: { itens: [] } },
    })
    expect(vazio?.situacaoDasSecoes.map((secao) => [secao.titulo, secao.obrigatoria, secao.concluida])).toEqual([
      ['Discussão assistencial', true, false],
      ['Apoio técnico-pedagógico / Educação Permanente', false, false],
      ['Encaminhamentos (compartilhados)', true, false],
      ['Participação do usuário', true, false],
      ['Próximos passos', false, false],
      ['Encerramento do encontro', true, false],
    ])
  })

  it('a Profissional da UBS do Caso salva o rascunho, e a Equipe vê o que ela preencheu, com quem alterou e quando', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    const salvo = salvar(servico, JULIANA, { discussao: COMPLETO.discussao!, proximosPassos: { texto: 'Rever em 30 dias.' } })

    expect(salvo).toMatchObject({ ok: true })
    const lido = registro(servico, ANA)
    expect(lido).toMatchObject({
      secoes: { discussao: COMPLETO.discussao, proximosPassos: { texto: 'Rever em 30 dias.' } },
      ultimaAlteracao: { por: 'Juliana Souza', em: '2026-04-16T13:00:00.000Z' },
    })
    expect(lido?.situacaoDasSecoes.filter((secao) => secao.concluida).map((secao) => secao.secao)).toEqual([
      'discussao',
      'proximosPassos',
    ])
  })

  it('salvar uma seção não apaga as outras', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)
    salvar(servico, ANA, { discussao: COMPLETO.discussao! })

    salvar(servico, CARLOS, { encerramento: COMPLETO.encerramento! })

    expect(registro(servico)).toMatchObject({
      secoes: { discussao: COMPLETO.discussao, encerramento: COMPLETO.encerramento },
      ultimaAlteracao: { por: 'Carlos Gomes' },
    })
  })

  it('o rascunho aceita seções incompletas e diz o que falta para encerrar', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    salvar(servico, CARLOS, {
      encaminhamentos: {
        itens: [{ responsavel: null, acao: '', prazo: null }],
        compartilhadoComUsuario: 'SIM',
        validacao: { usuario: false, familia: false, outro: null },
      },
    })

    expect(Object.keys(registro(servico)?.pendencias ?? {})).toEqual([
      'discussao.sintese',
      'discussao.consensos',
      'encaminhamentos.itens.0.responsavel',
      'encaminhamentos.itens.0.acao',
      'encaminhamentos.itens.0.prazo',
      'encaminhamentos.validacao',
      'participacao.participou',
      'participacao.formas',
      'participacao.contribuicoes',
      'participacao.pactuacao',
      'encerramento.construirPts',
      'encerramento.novoMatriciamento',
    ])
  })
})

describe('quem edita o Registro (ADR 0007)', () => {
  it.each([
    ['o Profissional de Referência', CARLOS],
    ['a Matriciadora da composição', ANA],
    ['a Profissional da UBS da eSF do Caso', JULIANA],
  ])('%s edita enquanto o Caso está em discussão', (_quem, email) => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    expect(salvar(servico, email, { proximosPassos: { texto: 'Rever em 30 dias.' } })).toMatchObject({ ok: true })
    expect(registro(servico, email)?.editavel).toBe(true)
  })

  it.each([
    ['o Matriciador fora da composição', TIAGO],
    ['o Profissional da UBS de outra eSF', RENATO],
    ['o Profissional de outra UBS', 'fabio.nogueira@exemplo.org'],
    ['o Coordenador da RAPS', PAULO],
  ])('%s não edita, e o Registro fica como estava', (_quem, email) => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    expect(salvar(servico, email, { proximosPassos: { texto: 'Outro texto.' } })).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(registro(servico)?.ultimaAlteracao).toBeNull()
  })

  it('o Matriciador fora da composição e o Coordenador leem o Registro, sem editar', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    expect(registro(servico, TIAGO)?.editavel).toBe(false)
    expect(registro(servico, PAULO)?.editavel).toBe(false)
  })
})

describe('validações do Registro', () => {
  it.each<[string, Partial<SecoesDoRegistro>, string]>([
    ['síntese com mais de 1.000 caracteres', { discussao: { sintese: 'a'.repeat(1001), consensos: '' } }, 'discussao.sintese'],
    ['consensos com mais de 500 caracteres', { discussao: { sintese: '', consensos: 'a'.repeat(501) } }, 'discussao.consensos'],
    [
      'prazo anterior à data da Reunião',
      {
        encaminhamentos: {
          itens: [{ responsavel: 'APS', acao: 'Visita domiciliar.', prazo: '2026-04-15' }],
          compartilhadoComUsuario: null,
          validacao: { usuario: false, familia: false, outro: null },
        },
      },
      'encaminhamentos.itens.0.prazo',
    ],
    [
      'prazo com data inexistente',
      {
        encaminhamentos: {
          itens: [{ responsavel: 'APS', acao: 'Visita domiciliar.', prazo: '2026-02-30' }],
          compartilhadoComUsuario: null,
          validacao: { usuario: false, familia: false, outro: null },
        },
      },
      'encaminhamentos.itens.0.prazo',
    ],
    [
      'material em formato não aceito',
      {
        apoio: {
          acoes: '',
          tiposDeAcao: [],
          outroTipo: '',
          materiais: [{ tipo: 'ARQUIVO', nome: 'planilha.xlsx', formato: 'application/vnd.ms-excel', tamanho: 1000 }],
        },
      },
      'apoio.materiais.0',
    ],
    [
      'material acima de 10 MB',
      {
        apoio: {
          acoes: '',
          tiposDeAcao: [],
          outroTipo: '',
          materiais: [{ tipo: 'ARQUIVO', nome: 'aula.mp4', formato: 'video/mp4', tamanho: 11 * 1024 * 1024 }],
        },
      },
      'apoio.materiais.0',
    ],
    [
      'link inválido',
      { apoio: { acoes: '', tiposDeAcao: [], outroTipo: '', materiais: [{ tipo: 'LINK', url: 'linha-guia' }] } },
      'apoio.materiais.0',
    ],
    [
      'contribuições com mais de 1.000 caracteres',
      { participacao: { participou: null, formas: [], contribuicoes: 'a'.repeat(1001), pactuacao: null, observacoes: '' } },
      'participacao.contribuicoes',
    ],
    [
      'observações com mais de 500 caracteres',
      { participacao: { participou: null, formas: [], contribuicoes: '', pactuacao: null, observacoes: 'a'.repeat(501) } },
      'participacao.observacoes',
    ],
  ])('%s é recusado, e nada é salvo', (_caso, secoes, campo) => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    expect(salvar(servico, CARLOS, secoes)).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { [campo]: expect.any(String) } },
    })
    expect(registro(servico)?.ultimaAlteracao).toBeNull()
  })

  it('materiais em PDF, PPT ou vídeo de até 10 MB e links são aceitos', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    const salvo = salvar(servico, ANA, {
      apoio: {
        acoes: 'Roda de conversa sobre crises de pânico.',
        tiposDeAcao: ['MINIOFICINA_OU_RODA_DE_CONVERSA', 'OUTRO'],
        outroTipo: 'Material para a sala de espera',
        materiais: [
          { tipo: 'ARQUIVO', nome: 'linha-guia.pdf', formato: 'application/pdf', tamanho: 2_000_000 },
          { tipo: 'ARQUIVO', nome: 'roda.pptx', formato: '', tamanho: 500_000 },
          { tipo: 'LINK', url: 'https://www.gov.br/saude/linha-de-cuidado' },
        ],
      },
    })

    expect(salvo).toMatchObject({ ok: true })
    expect(registro(servico)?.situacaoDasSecoes.find((secao) => secao.secao === 'apoio')?.concluida).toBe(true)
  })

  it('"Outro" tipo de ação marcado sem texto fica pendente', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    salvar(servico, ANA, { apoio: { acoes: '', tiposDeAcao: ['OUTRO'], outroTipo: ' ', materiais: [] } })

    expect(registro(servico)?.pendencias).toHaveProperty('apoio.outroTipo')
  })
})

describe('encerrar o Caso (US 121, 122, 129)', () => {
  it('Caso sem Encaminhamento não encerra, e "Encerrar Caso" vem bloqueado com a explicação', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)
    salvar(servico, JULIANA, { ...COMPLETO, encaminhamentos: { ...COMPLETO.encaminhamentos!, itens: [] } })

    expect(registro(servico)?.encerrar).toEqual({
      disponivel: false,
      motivo: expect.stringContaining('Encaminhamentos (compartilhados)'),
    })
    expect(encerrar(servico)).toMatchObject({
      ok: false,
      erro: { codigo: 'REGISTRO_INCOMPLETO', campos: { 'encaminhamentos.itens': expect.any(String) } },
    })
    expect(registro(servico)?.situacaoDoCaso).toBe('EM_DISCUSSAO')
    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), MATEUS)).toMatchObject({ dados: { estado: 'REUNIAO_AGENDADA' } })
  })

  it('com o Registro completo, o Caso passa a Em acompanhamento na hora, com o fim real registrado', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)
    salvar(servico, JULIANA, COMPLETO)
    expect(registro(servico, ANA)?.encerrar).toEqual({ disponivel: true })

    expect(encerrar(servico, ANA)).toMatchObject({ ok: true, dados: { casoEmDiscussao: null } })

    const andamento = servico.reuniao.andamentoDaReuniao(entrarComo(servico, CARLOS), REUNIAO)
    expect(andamento).toMatchObject({
      ok: true,
      dados: { reuniao: { estado: 'EM_ANDAMENTO', casos: [{ casoId: MATEUS, situacao: 'ENCERRADO', fimReal: '2026-04-16T13:00:00.000Z' }, {}] } },
    })
    expect(servico.analise.abrirCaso(entrarComo(servico, CARLOS), MATEUS)).toMatchObject({
      dados: { estado: 'EM_ACOMPANHAMENTO', aba: 'EM_ACOMPANHAMENTO' },
    })
    expect(servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), MATEUS)).toMatchObject({
      dados: { rotuloDoEstado: 'Em acompanhamento' },
    })
  })

  it('depois de encerrado, o Registro fica só para leitura para todos, e a UBS o lê', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)
    salvar(servico, JULIANA, COMPLETO)
    encerrar(servico)

    for (const email of [CARLOS, ANA, JULIANA]) {
      expect(salvar(servico, email, { proximosPassos: { texto: 'Mais um passo.' } })).toMatchObject({
        ok: false,
        erro: { codigo: 'REGISTRO_SO_PARA_LEITURA' },
      })
    }
    expect(registro(servico, JULIANA)).toMatchObject({
      situacaoDoCaso: 'ENCERRADO',
      editavel: false,
      encerrar: { disponivel: false },
      secoes: { encaminhamentos: { itens: [{ responsavel: 'APS' }, { responsavel: 'CAPS' }] } },
    })
  })

  it('encerrado um Caso, a Equipe abre o próximo', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)
    salvar(servico, CARLOS, COMPLETO)
    encerrar(servico)

    expect(servico.reuniao.abrirDiscussao(entrarComo(servico, ANA), { reuniaoId: REUNIAO, casoId: LUCIA })).toMatchObject({
      ok: true,
      dados: { casoEmDiscussao: LUCIA },
    })
  })

  it('a Profissional da UBS preenche, mas não encerra o Caso', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)
    salvar(servico, JULIANA, COMPLETO)

    expect(registro(servico, JULIANA)).toMatchObject({
      daEquipeDaReuniao: false,
      encerrar: { disponivel: false, motivo: expect.stringContaining('Equipe da Reunião') },
    })
    expect(registro(servico, ANA)).toMatchObject({ daEquipeDaReuniao: true, encerrar: { disponivel: true } })
    expect(encerrar(servico, JULIANA)).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })

  it('um Caso que aguarda não é encerrado', () => {
    const servico = criarServicoDeTeste()
    emDiscussao(servico)

    expect(encerrar(servico, CARLOS, LUCIA)).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' } })
  })
})
