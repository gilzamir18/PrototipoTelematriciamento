import { describe, expect, it } from 'vitest'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import { AGORA_DOS_TESTES, criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const JULIANA = 'juliana.souza@exemplo.org' // Profissional da UBS Santa Esperança (eSF Ipê)
const RENATO = 'renato.farias@exemplo.org' // Profissional da UBS Santa Esperança (eSF Jacarandá)
const LUANA = 'luana.prado@exemplo.org' // Profissional da UBS Centro
const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora do CAPS Geral Norte
const HELENA = 'helena.vasconcelos@exemplo.org' // Profissional de Referência do CAPS AD Norte
const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS
const MARTA = 'marta.ribeiro@exemplo.org' // Administradora do sistema

const CAMPOS_COMPLETOS = {
  diagnostico: 'Episódio depressivo moderado com sobrecarga no cuidado familiar.',
  objetivosDoCuidado: 'Reduzir sintomas depressivos e fortalecer a rede de apoio familiar.',
  metasEAcoes: 'Consultas quinzenais na UBS, grupo de mulheres no CRAS e visita domiciliar compartilhada em 15 dias.',
  responsabilidades: 'APS: seguimento quinzenal; CAPS: matriciamento; Família: revezamento no cuidado da mãe.',
  avaliacaoERevisao: 'Reavaliação conjunta em 30 dias com revisão de metas conforme adesão e resposta clínica.',
}

describe('construção do PTS: rascunho, definitivo, obrigatoriedade e limites (US 131, 132)', () => {
  it('permite salvar rascunho com campos vazios em EM_ACOMPANHAMENTO e preserva a última gravação com carimbo', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico1 = criarServicoDeTeste({ armazenamento, agora: AGORA_DOS_TESTES })
    const juliana = entrarComo(servico1, JULIANA)

    const rascunho = servico1.pts.salvarRascunho(juliana, {
      casoId: 'caso-discutido-claudia',
      campos: {
        diagnostico: 'Diagnóstico inicial em construção.',
        objetivosDoCuidado: '',
        metasEAcoes: '',
        responsabilidades: '',
        avaliacaoERevisao: '',
      },
    })

    expect(rascunho).toMatchObject({
      ok: true,
      dados: {
        casoId: 'caso-discutido-claudia',
        existe: true,
        situacao: 'RASCUNHO',
        rotuloDaSituacao: 'Rascunho',
        editavel: true,
        campos: { diagnostico: 'Diagnóstico inicial em construção.', objetivosDoCuidado: '' },
        ultimaAlteracao: { por: 'Juliana Souza', em: AGORA_DOS_TESTES.toISOString() },
      },
    })

    // Outra pessoa da Equipe edita o mesmo PTS mais tarde: não há versões, última gravação vale.
    const depois = new Date(AGORA_DOS_TESTES.getTime() + 60 * 60 * 1000)
    const servico2 = criarServicoDeTeste({ armazenamento, agora: depois })
    const ana = entrarComo(servico2, ANA)

    const definitivo = servico2.pts.salvarDefinitivo(ana, {
      casoId: 'caso-discutido-claudia',
      campos: CAMPOS_COMPLETOS,
    })

    expect(definitivo).toMatchObject({
      ok: true,
      dados: {
        casoId: 'caso-discutido-claudia',
        existe: true,
        situacao: 'DEFINITIVO',
        rotuloDaSituacao: 'Definitivo',
        campos: CAMPOS_COMPLETOS,
        ultimaAlteracao: { por: 'Ana Lima', em: depois.toISOString() },
      },
    })
  })

  it('recusa valores acima do limite já no rascunho com CAMPOS_INVALIDOS', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)

    const resultado = servico.pts.salvarRascunho(juliana, {
      casoId: 'caso-discutido-claudia',
      campos: {
        diagnostico: 'a'.repeat(1001),
        objetivosDoCuidado: 'b'.repeat(501),
        metasEAcoes: 'c'.repeat(1001),
        responsabilidades: 'd'.repeat(501),
        avaliacaoERevisao: 'e'.repeat(501),
      },
    })

    expect(resultado).toMatchObject({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        campos: {
          diagnostico: expect.stringContaining('1.000'),
          objetivosDoCuidado: expect.stringContaining('500'),
          metasEAcoes: expect.stringContaining('1.000'),
          responsabilidades: expect.stringContaining('500'),
          avaliacaoERevisao: expect.stringContaining('500'),
        },
      },
    })
  })

  it('exige todos os 5 campos preenchidos e dentro do limite para salvar como definitivo', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)

    const vazio = servico.pts.salvarDefinitivo(juliana, {
      casoId: 'caso-discutido-claudia',
      campos: {
        diagnostico: '   ',
        objetivosDoCuidado: '',
        metasEAcoes: '',
        responsabilidades: '',
        avaliacaoERevisao: '',
      },
    })

    expect(vazio).toMatchObject({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        campos: {
          diagnostico: expect.any(String),
          objetivosDoCuidado: expect.any(String),
          metasEAcoes: expect.any(String),
          responsabilidades: expect.any(String),
          avaliacaoERevisao: expect.any(String),
        },
      },
    })

    const acimaDoLimite = servico.pts.salvarDefinitivo(juliana, {
      casoId: 'caso-discutido-claudia',
      campos: { ...CAMPOS_COMPLETOS, diagnostico: 'x'.repeat(1001) },
    })

    expect(acimaDoLimite).toMatchObject({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        campos: { diagnostico: expect.stringContaining('1.000') },
      },
    })
  })

  it('grava criadoPor/criadoEm na primeira gravação e preserva ao editar posteriormente', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico1 = criarServicoDeTeste({ armazenamento, agora: AGORA_DOS_TESTES })
    const carlos = entrarComo(servico1, CARLOS)
    const juliana = entrarComo(servico1, JULIANA)

    expect(servico1.reuniao.iniciar(carlos, 'reuniao-presencial-mateus').ok).toBe(true)
    expect(servico1.reuniao.abrirDiscussao(carlos, { reuniaoId: 'reuniao-presencial-mateus', casoId: 'caso-reuniao-mateus' }).ok).toBe(true)
    expect(
      servico1.registro.salvarRascunho(juliana, {
        casoId: 'caso-reuniao-mateus',
        secoes: {
          discussao: { sintese: 'Crises de pânico.', consensos: 'Acompanhamento na APS.' },
          encaminhamentos: {
            itens: [{ responsavel: 'APS', acao: 'Consultas quinzenais.', prazo: '2026-04-20' }],
            compartilhadoComUsuario: 'SIM',
            validacao: { usuario: true, familia: false, outro: null },
          },
          participacao: {
            participou: 'SIM',
            formas: ['SINCRONA'],
            contribuicoes: 'Aceita acompanhamento.',
            pactuacao: 'SIM',
            observacoes: '',
          },
          encerramento: { construirPts: 'SIM', novoMatriciamento: 'A_DEFINIR' },
        },
      }).ok,
    ).toBe(true)
    expect(servico1.reuniao.encerrarCaso(carlos, { reuniaoId: 'reuniao-presencial-mateus', casoId: 'caso-reuniao-mateus' }).ok).toBe(true)

    expect(servico1.pts.ptsDoCaso(juliana, 'caso-reuniao-mateus')).toMatchObject({
      ok: true,
      dados: { existe: false, optouPorPtsNoEncontro: true, criado: null, ultimaAlteracao: null },
    })

    const primeiro = servico1.pts.salvarRascunho(juliana, { casoId: 'caso-reuniao-mateus', campos: CAMPOS_COMPLETOS })
    expect(primeiro).toMatchObject({
      ok: true,
      dados: {
        criado: { por: 'Juliana Souza', em: AGORA_DOS_TESTES.toISOString() },
        ultimaAlteracao: { por: 'Juliana Souza', em: AGORA_DOS_TESTES.toISOString() },
      },
    })

    const depois = new Date(AGORA_DOS_TESTES.getTime() + 2 * 60 * 60 * 1000)
    const servico2 = criarServicoDeTeste({ armazenamento, agora: depois })
    const segundo = servico2.pts.salvarDefinitivo(entrarComo(servico2, ANA), {
      casoId: 'caso-reuniao-mateus',
      campos: CAMPOS_COMPLETOS,
    })

    expect(segundo).toMatchObject({
      ok: true,
      dados: {
        situacao: 'DEFINITIVO',
        criado: { por: 'Juliana Souza', em: AGORA_DOS_TESTES.toISOString() },
        ultimaAlteracao: { por: 'Ana Lima', em: depois.toISOString() },
      },
    })
  })
})

describe('permissões e bloqueio por estado do Caso (US 23, 131–133, 137)', () => {
  it('Profissional de outra eSF da mesma UBS e membros da Equipe do Caso podem editar em EM_ACOMPANHAMENTO', () => {
    const servico = criarServicoDeTeste()

    expect(
      servico.pts.salvarRascunho(entrarComo(servico, RENATO), {
        casoId: 'caso-discutido-claudia',
        campos: CAMPOS_COMPLETOS,
      }),
    ).toMatchObject({ ok: true })

    expect(
      servico.pts.salvarDefinitivo(entrarComo(servico, CARLOS), {
        casoId: 'caso-discutido-claudia',
        campos: CAMPOS_COMPLETOS,
      }),
    ).toMatchObject({ ok: true })
  })

  it.each([
    ['Profissional de outra UBS', LUANA],
    ['Profissional de outra Equipe', HELENA],
    ['Coordenador da RAPS', PAULO],
    ['Administradora do sistema', MARTA],
  ])('%s recebe SEM_PERMISSAO ao tentar salvar rascunho ou definitivo', (_quem, email) => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, email)

    expect(servico.pts.salvarRascunho(sessao, { casoId: 'caso-discutido-claudia', campos: CAMPOS_COMPLETOS })).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.pts.salvarDefinitivo(sessao, { casoId: 'caso-discutido-claudia', campos: CAMPOS_COMPLETOS })).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('Administradora do sistema recebe SEM_PERMISSAO na listagem e na abertura de PTS', () => {
    const servico = criarServicoDeTeste()
    const marta = entrarComo(servico, MARTA)

    expect(servico.pts.listar(marta)).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
    expect(servico.pts.ptsDoCaso(marta, 'caso-discutido-claudia')).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })

  it('PTS fica só para leitura quando o Caso está CONCLUIDO (US 137)', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)
    const carlos = entrarComo(servico, CARLOS)

    expect(servico.pts.ptsDoCaso(juliana, 'caso-concluido-raimunda')).toMatchObject({
      ok: true,
      dados: {
        casoId: 'caso-concluido-raimunda',
        estadoDoCaso: 'CONCLUIDO',
        editavel: false,
        motivoSomenteLeitura: expect.stringContaining('concluído'),
      },
    })

    for (const sessao of [juliana, carlos]) {
      expect(servico.pts.salvarRascunho(sessao, { casoId: 'caso-concluido-raimunda', campos: CAMPOS_COMPLETOS })).toMatchObject({
        ok: false,
        erro: { codigo: 'PTS_SO_PARA_LEITURA' },
      })
      expect(servico.pts.salvarDefinitivo(sessao, { casoId: 'caso-concluido-raimunda', campos: CAMPOS_COMPLETOS })).toMatchObject({
        ok: false,
        erro: { codigo: 'PTS_SO_PARA_LEITURA' },
      })
    }
  })

  it.each([
    ['RASCUNHO', 'caso-rascunho-maria'],
    ['ENVIADO', 'caso-enviado-raimunda'],
    ['EM_ANALISE', 'caso-em-analise-maria'],
    ['AGUARDANDO_INFORMACOES', 'caso-aguardando-francisca'],
    ['REUNIAO_AGENDADA', 'caso-reuniao-antonio'],
  ])('recusa criação/edição de PTS quando o Caso está em %s', (_estado, casoId) => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)

    expect(servico.pts.ptsDoCaso(juliana, casoId)).toMatchObject({
      ok: true,
      dados: { editavel: false },
    })
    expect(servico.pts.salvarRascunho(juliana, { casoId, campos: CAMPOS_COMPLETOS })).toMatchObject({
      ok: false,
      erro: { codigo: 'PTS_SO_PARA_LEITURA' },
    })
    expect(servico.pts.salvarDefinitivo(juliana, { casoId, campos: CAMPOS_COMPLETOS })).toMatchObject({
      ok: false,
      erro: { codigo: 'PTS_SO_PARA_LEITURA' },
    })
  })

  it('Caso inexistente retorna NAO_ENCONTRADO', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)

    expect(servico.pts.ptsDoCaso(juliana, 'caso-inexistente')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
    expect(servico.pts.salvarRascunho(juliana, { casoId: 'caso-inexistente', campos: CAMPOS_COMPLETOS })).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('listagem no menu PTS e dados de demonstração (US 23, 133, 145)', () => {
  it('lista apenas os PTS dos Casos visíveis para cada Conta e o Coordenador da RAPS lê todos sem poder editar', () => {
    const servico = criarServicoDeTeste()

    const listaJuliana = servico.pts.listar(entrarComo(servico, JULIANA))
    expect(listaJuliana.ok).toBe(true)
    if (!listaJuliana.ok) return
    expect(listaJuliana.dados.itens.map((item) => item.casoId)).toEqual(
      expect.arrayContaining(['caso-discutido-claudia', 'caso-acompanhamento-joao', 'caso-concluido-raimunda']),
    )

    // Equipe do CAPS Geral Norte vê os Casos encaminhados a ela (Cláudia e Raimunda), mas não o do João (CAPS i Norte).
    const listaCarlos = servico.pts.listar(entrarComo(servico, CARLOS))
    expect(listaCarlos.ok).toBe(true)
    if (!listaCarlos.ok) return
    expect(listaCarlos.dados.itens.map((item) => item.casoId).sort()).toEqual([
      'caso-concluido-raimunda',
      'caso-discutido-claudia',
    ])

    // Outra UBS sem PTS vê lista vazia.
    const listaLuana = servico.pts.listar(entrarComo(servico, LUANA))
    expect(listaLuana).toMatchObject({ ok: true, dados: { itens: [], pendentes: [] } })

    // Coordenador da RAPS vê todos os PTS, todos somente leitura.
    const listaPaulo = servico.pts.listar(entrarComo(servico, PAULO))
    expect(listaPaulo.ok).toBe(true)
    if (!listaPaulo.ok) return
    expect(listaPaulo.dados.itens.map((item) => item.casoId)).toEqual(
      expect.arrayContaining(['caso-discutido-claudia', 'caso-acompanhamento-joao', 'caso-concluido-raimunda']),
    )
    expect(listaPaulo.dados.itens.every((item) => item.editavel === false)).toBe(true)
    expect(servico.pts.ptsDoCaso(entrarComo(servico, PAULO), 'caso-discutido-claudia')).toMatchObject({
      ok: true,
      dados: { existe: true, situacao: 'DEFINITIVO', editavel: false },
    })
  })

  it('mostra Casos em EM_ACOMPANHAMENTO que optaram por PTS na Reunião como pendentes até o primeiro salvamento', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)
    const juliana = entrarComo(servico, JULIANA)

    // Inicia a Reunião de hoje, abre M.S., preenche o Registro com construirPts = SIM e encerra o Caso.
    expect(servico.reuniao.iniciar(carlos, 'reuniao-presencial-mateus').ok).toBe(true)
    expect(servico.reuniao.abrirDiscussao(carlos, { reuniaoId: 'reuniao-presencial-mateus', casoId: 'caso-reuniao-mateus' }).ok).toBe(true)
    expect(
      servico.registro.salvarRascunho(juliana, {
        casoId: 'caso-reuniao-mateus',
        secoes: {
          discussao: { sintese: 'Crises de pânico.', consensos: 'Acompanhamento na APS com apoio do CAPS.' },
          encaminhamentos: {
            itens: [{ responsavel: 'APS', acao: 'Consultas quinzenais.', prazo: '2026-04-20' }],
            compartilhadoComUsuario: 'SIM',
            validacao: { usuario: true, familia: false, outro: null },
          },
          participacao: {
            participou: 'SIM',
            formas: ['SINCRONA'],
            contribuicoes: 'Aceita acompanhamento.',
            pactuacao: 'SIM',
            observacoes: '',
          },
          encerramento: { construirPts: 'SIM', novoMatriciamento: 'A_DEFINIR' },
        },
      }).ok,
    ).toBe(true)
    expect(servico.reuniao.encerrarCaso(carlos, { reuniaoId: 'reuniao-presencial-mateus', casoId: 'caso-reuniao-mateus' }).ok).toBe(true)

    const antes = servico.pts.listar(juliana)
    expect(antes.ok).toBe(true)
    if (!antes.ok) return
    expect(antes.dados.pendentes.map((item) => item.casoId)).toContain('caso-reuniao-mateus')
    expect(antes.dados.itens.map((item) => item.casoId)).not.toContain('caso-reuniao-mateus')

    // Ao salvar o rascunho, sai de pendentes e entra em itens.
    expect(servico.pts.salvarRascunho(juliana, { casoId: 'caso-reuniao-mateus', campos: CAMPOS_COMPLETOS }).ok).toBe(true)
    const depois = servico.pts.listar(juliana)
    expect(depois.ok).toBe(true)
    if (!depois.ok) return
    expect(depois.dados.pendentes.map((item) => item.casoId)).not.toContain('caso-reuniao-mateus')
    expect(depois.dados.itens.map((item) => item.casoId)).toContain('caso-reuniao-mateus')
  })
})
