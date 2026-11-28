import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê
const RASCUNHO_DA_JULIANA = 'caso-rascunho-antonio' // da UBS Santa Esperança, sem Anexos
const MB = 1024 * 1024

describe('anexar à Solicitação (US 55, 57)', () => {
  it('o Profissional da UBS anexa um genograma em PNG e o vê em "Arquivos anexados" com nome, tipo, tamanho, quem enviou e quando', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    const anexado = servico.anexo.anexarNaSolicitacao(sessao, {
      casoId: RASCUNHO_DA_JULIANA,
      categoria: 'GENOGRAMA',
      arquivo: { nome: 'genograma-antonio.png', tipo: 'image/png', tamanho: 350 * 1024 },
    })

    expect(anexado.ok).toBe(true)
    expect(servico.anexo.anexosDoCaso(sessao, RASCUNHO_DA_JULIANA)).toEqual({
      ok: true,
      dados: [
        {
          id: expect.any(String),
          casoId: RASCUNHO_DA_JULIANA,
          categoria: 'GENOGRAMA',
          nome: 'genograma-antonio.png',
          tipo: 'PNG',
          tamanho: 358400,
          enviadoPor: 'Juliana Souza',
          enviadoEm: '2026-04-16T13:00:00.000Z',
        },
      ],
    })
  })
})

function anexar(
  servico: ReturnType<typeof criarServicoDeTeste>,
  arquivo: { nome: string; tipo: string; tamanho: number },
  { email = JULIANA, casoId = RASCUNHO_DA_JULIANA, categoria = 'OUTRO' as const } = {},
) {
  return servico.anexo.anexarNaSolicitacao(entrarComo(servico, email), { casoId, categoria, arquivo })
}

describe('formatos aceitos: PDF, PNG e JPG (US 55)', () => {
  it.each([
    ['relatorio.pdf', 'application/pdf', 'PDF'],
    ['ecomapa.PNG', 'image/png', 'PNG'],
    ['foto.jpg', 'image/jpeg', 'JPG'],
    ['foto.jpeg', 'image/jpeg', 'JPG'],
  ])('aceita "%s" (%s) e o lista como %s', (nome, tipo, formato) => {
    const servico = criarServicoDeTeste()

    expect(anexar(servico, { nome, tipo, tamanho: 2 * MB })).toMatchObject({ ok: true, dados: { nome, tipo: formato } })
  })
})

describe('validação por extensão, tipo e tamanho, com mensagem clara (US 56, RNF07)', () => {
  it.each([
    ['planilha.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ['relatorio.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['sem-extensao', 'application/pdf'],
    ['animacao.gif', 'image/gif'],
  ])('recusa "%s" (%s): formato não aceito', (nome, tipo) => {
    const servico = criarServicoDeTeste()

    expect(anexar(servico, { nome, tipo, tamanho: MB })).toEqual({
      ok: false,
      erro: {
        codigo: 'FORMATO_NAO_ACEITO',
        mensagem: `O arquivo "${nome}" não está num formato aceito. Anexe um arquivo PDF, PNG ou JPG.`,
      },
    })
  })

  it.each([
    ['genograma.png', 'application/pdf'],
    ['relatorio.pdf', 'image/png'],
    ['foto.jpg', ''],
    ['virus.pdf', 'application/x-msdownload'],
  ])('recusa "%s" com tipo "%s": a extensão não corresponde ao tipo do arquivo', (nome, tipo) => {
    const servico = criarServicoDeTeste()

    const recusado = anexar(servico, { nome, tipo, tamanho: MB })

    expect(recusado).toMatchObject({ ok: false, erro: { codigo: 'FORMATO_NAO_ACEITO' } })
    if (!recusado.ok) expect(recusado.erro.mensagem).toMatch(/não corresponde à extensão/)
  })

  it('aceita exatamente 10 MB', () => {
    const servico = criarServicoDeTeste()

    expect(anexar(servico, { nome: 'exames.pdf', tipo: 'application/pdf', tamanho: 10 * MB })).toMatchObject({ ok: true })
  })

  it('recusa acima de 10 MB e diz o tamanho do arquivo', () => {
    const servico = criarServicoDeTeste()

    expect(anexar(servico, { nome: 'exames.pdf', tipo: 'application/pdf', tamanho: 12.4 * MB })).toEqual({
      ok: false,
      erro: {
        codigo: 'TAMANHO_EXCEDIDO',
        mensagem: 'O arquivo "exames.pdf" tem 12,4 MB e passa do limite de 10 MB. Reduza o arquivo ou anexe outro.',
      },
    })
  })

  it('recusa arquivo vazio', () => {
    const servico = criarServicoDeTeste()

    expect(anexar(servico, { nome: 'vazio.pdf', tipo: 'application/pdf', tamanho: 0 })).toMatchObject({
      ok: false,
      erro: { codigo: 'ARQUIVO_VAZIO', mensagem: 'O arquivo "vazio.pdf" está vazio. Escolha outro arquivo.' },
    })
  })

  it('o arquivo recusado não entra em "Arquivos anexados"', () => {
    const servico = criarServicoDeTeste()
    anexar(servico, { nome: 'planilha.xlsx', tipo: 'application/vnd.ms-excel', tamanho: MB })
    anexar(servico, { nome: 'exames.pdf', tipo: 'application/pdf', tamanho: 11 * MB })

    expect(servico.anexo.anexosDoCaso(entrarComo(servico, JULIANA), RASCUNHO_DA_JULIANA)).toEqual({ ok: true, dados: [] })
  })
})

const PDF = { nome: 'relatorio.pdf', tipo: 'application/pdf', tamanho: MB }

describe('quem anexa (US 55)', () => {
  it('a colega de outra eSF da mesma UBS anexa ao rascunho, e o anexo carimba a última alteração da Solicitação', () => {
    const servico = criarServicoDeTeste()

    expect(anexar(servico, PDF)).toMatchObject({ ok: true }) // rascunho criado por Renato Farias (eSF Jacarandá)

    expect(servico.caso.abrirSolicitacao(entrarComo(servico, JULIANA), RASCUNHO_DA_JULIANA)).toMatchObject({
      dados: { alteradoPor: 'Juliana Souza', alteradoEm: '2026-04-16T13:00:00.000Z' },
    })
  })

  it('Profissional da UBS de outra UBS não anexa', () => {
    const servico = criarServicoDeTeste()

    expect(anexar(servico, PDF, { email: 'luana.prado@exemplo.org' })).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it.each(['carlos.gomes@exemplo.org', 'ana.lima@exemplo.org', 'paulo.mendes@exemplo.org', 'marta.ribeiro@exemplo.org'])(
    '%s (fora do Perfil Profissional da UBS) não anexa',
    (email) => {
      const servico = criarServicoDeTeste()

      expect(anexar(servico, PDF, { email })).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
    },
  )

  it('Solicitação inexistente', () => {
    const servico = criarServicoDeTeste()

    expect(anexar(servico, PDF, { casoId: 'caso-que-nao-existe' })).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })

  it('categoria fora de genograma, ecomapa e outro', () => {
    const servico = criarServicoDeTeste()

    const recusado = servico.anexo.anexarNaSolicitacao(entrarComo(servico, JULIANA), {
      casoId: RASCUNHO_DA_JULIANA,
      categoria: 'FOTO' as 'OUTRO',
      arquivo: PDF,
    })

    expect(recusado).toMatchObject({ ok: false, erro: { codigo: 'CAMPOS_INVALIDOS' } })
  })

  it('sessão de Conta inativa não anexa', () => {
    const servico = criarServicoDeTeste()

    expect(
      servico.anexo.anexarNaSolicitacao({ id: 'sessao-inexistente' }, { casoId: RASCUNHO_DA_JULIANA, categoria: 'OUTRO', arquivo: PDF }),
    ).toMatchObject({ ok: false, erro: { codigo: 'SESSAO_INVALIDA' } })
  })
})

describe('quem vê "Arquivos anexados" (spec #1, "Organização, Contas e visibilidade")', () => {
  function comAnexo() {
    const servico = criarServicoDeTeste()
    anexar(servico, PDF)
    return servico
  }

  it.each([JULIANA, 'renato.farias@exemplo.org', 'paulo.mendes@exemplo.org'])('%s vê os Anexos do rascunho', (email) => {
    const servico = comAnexo()

    expect(servico.anexo.anexosDoCaso(entrarComo(servico, email), RASCUNHO_DA_JULIANA)).toMatchObject({
      ok: true,
      dados: [{ nome: 'relatorio.pdf' }],
    })
  })

  it.each([
    ['luana.prado@exemplo.org', 'Profissional da UBS de outra UBS'],
    ['carlos.gomes@exemplo.org', 'Profissional de Referência, antes do Envio'],
    ['ana.lima@exemplo.org', 'Matriciador, antes do Envio'],
    ['marta.ribeiro@exemplo.org', 'Administrador do sistema'],
  ])('%s (%s) não vê', (email) => {
    const servico = comAnexo()

    expect(servico.anexo.anexosDoCaso(entrarComo(servico, email), RASCUNHO_DA_JULIANA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

describe('abrir um Anexo (US 58)', () => {
  it('mostra o aviso de que a visualização não está disponível no protótipo', () => {
    const servico = criarServicoDeTeste()
    const anexado = anexar(servico, PDF)
    if (!anexado.ok) throw new Error(anexado.erro.mensagem)

    expect(servico.anexo.abrirAnexo(entrarComo(servico, 'paulo.mendes@exemplo.org'), anexado.dados.id)).toEqual({
      ok: true,
      dados: {
        anexo: anexado.dados,
        visualizacaoDisponivel: false,
        aviso:
          'A visualização de arquivos não está disponível no protótipo. Ele guarda só os dados do Anexo (nome, tipo, tamanho, quem enviou e quando), não o conteúdo do arquivo.',
      },
    })
  })

  it('quem não vê o Caso não abre o Anexo', () => {
    const servico = criarServicoDeTeste()
    const anexado = anexar(servico, PDF)
    if (!anexado.ok) throw new Error(anexado.erro.mensagem)

    expect(servico.anexo.abrirAnexo(entrarComo(servico, 'luana.prado@exemplo.org'), anexado.dados.id)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('Anexo inexistente', () => {
    const servico = criarServicoDeTeste()

    expect(servico.anexo.abrirAnexo(entrarComo(servico, JULIANA), 'anexo-que-nao-existe')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('dados de demonstração', () => {
  it('o rascunho de Maria Santos já tem genograma, ecomapa e um relatório, válidos pelas regras dos Anexos', () => {
    const servico = criarServicoDeTeste()

    const lista = servico.anexo.anexosDoCaso(entrarComo(servico, JULIANA), 'caso-rascunho-maria')

    expect(lista).toMatchObject({
      ok: true,
      dados: [
        { categoria: 'GENOGRAMA', nome: 'genograma-familia-santos.png', tipo: 'PNG', enviadoPor: 'Juliana Souza' },
        { categoria: 'ECOMAPA', nome: 'ecomapa-maria-santos.jpg', tipo: 'JPG', enviadoPor: 'Juliana Souza' },
        { categoria: 'OUTRO', nome: 'relatorio-acompanhamento-esf.pdf', tipo: 'PDF', enviadoPor: 'Juliana Souza' },
      ],
    })
    if (lista.ok) {
      for (const anexo of lista.dados) {
        expect(anexo.tamanho).toBeGreaterThan(0)
        expect(anexo.tamanho).toBeLessThanOrEqual(10 * MB)
        expect(anexo.enviadoEm < '2026-04-16T13:00:00.000Z').toBe(true)
      }
    }
  })
})

describe('depois do Envio', () => {
  const ENVIADO_AO_CAPS_GERAL_NORTE = 'caso-enviado-raimunda'

  it('a Solicitação é só para leitura: não recebe Anexo novo', () => {
    const servico = criarServicoDeTeste()

    expect(anexar(servico, PDF, { casoId: ENVIADO_AO_CAPS_GERAL_NORTE })).toEqual({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA', mensagem: 'Esta Solicitação já foi enviada e agora é só para leitura.' },
    })
  })

  it('o Anexo enviado antes do Envio continua lá', () => {
    const servico = criarServicoDeTeste()

    expect(servico.anexo.anexosDoCaso(entrarComo(servico, JULIANA), ENVIADO_AO_CAPS_GERAL_NORTE)).toMatchObject({
      ok: true,
      dados: [{ nome: 'relatorio-psicologico.pdf', tipo: 'PDF' }],
    })
  })

  it.each(['carlos.gomes@exemplo.org', 'ana.lima@exemplo.org'])(
    '%s, da Equipe que recebeu o Caso, vê os Anexos e abre um',
    (email) => {
      const servico = criarServicoDeTeste()
      const sessao = entrarComo(servico, email)

      const lista = servico.anexo.anexosDoCaso(sessao, ENVIADO_AO_CAPS_GERAL_NORTE)

      expect(lista).toMatchObject({ ok: true, dados: [{ nome: 'relatorio-psicologico.pdf' }] })
      if (lista.ok) {
        expect(servico.anexo.abrirAnexo(sessao, lista.dados[0].id)).toMatchObject({
          ok: true,
          dados: { visualizacaoDisponivel: false },
        })
      }
    },
  )

  it.each([
    ['helena.vasconcelos@exemplo.org', 'Profissional de Referência de outra Equipe'],
    ['fernanda.dias@exemplo.org', 'Matriciador de outra Equipe'],
  ])('%s (%s) não vê', (email) => {
    const servico = criarServicoDeTeste()

    expect(servico.anexo.anexosDoCaso(entrarComo(servico, email), ENVIADO_AO_CAPS_GERAL_NORTE)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})
