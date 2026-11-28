import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const JULIANA = 'juliana.souza@exemplo.org'

const NOVO = { nome: 'Joana Pereira Lima', dataDeNascimento: '1990-03-12', municipio: 'Fortaleza' }

describe('cadastro do Usuário do SUS', () => {
  it('Profissional da UBS cadastra um Usuário do SUS e recebe o identificador local seguinte (US-000123)', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    const resultado = servico.usuarioSus.cadastrar(sessao, NOVO)

    expect(resultado).toMatchObject({
      ok: true,
      dados: { ...NOVO, identificador: 'US-000107', cpfCns: null },
    })
  })
})

describe('validação do cadastro do Usuário do SUS', () => {
  it('nome, data de nascimento e município são obrigatórios, cada um com a sua mensagem', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.cadastrar(entrarComo(servico, JULIANA), {
      nome: '  ',
      dataDeNascimento: '',
      municipio: '',
    })

    expect(resultado).toEqual({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        mensagem: 'Confira os campos destacados.',
        campos: {
          nome: 'Informe o nome do Usuário do SUS.',
          dataDeNascimento: 'Informe a data de nascimento.',
          municipio: 'Informe o município de residência.',
        },
      },
    })
  })

  it.each(['1990-02-30', '2026-04-17'])('data de nascimento inválida ou no futuro (%s) é recusada', (data) => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.cadastrar(entrarComo(servico, JULIANA), { ...NOVO, dataDeNascimento: data })

    expect(resultado).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { dataDeNascimento: expect.any(String) } },
    })
  })

  it('nome e município passam do limite de caracteres: recusados', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.cadastrar(entrarComo(servico, JULIANA), {
      ...NOVO,
      nome: 'a'.repeat(121),
      municipio: 'b'.repeat(81),
    })

    expect(resultado).toMatchObject({
      ok: false,
      erro: {
        campos: {
          nome: 'O nome pode ter até 120 caracteres.',
          municipio: 'O município pode ter até 80 caracteres.',
        },
      },
    })
  })
})

describe('CPF/CNS do Usuário do SUS (só mascarado)', () => {
  it.each([
    ['CPF mascarado', '703.XXX.XXX-XX', '703.XXX.XXX-XX'],
    ['CNS mascarado', '898 XXXX XXXX XXXX', '898 XXXX XXXX XXXX'],
    ['CPF mascarado sem pontuação e com x minúsculo', '703xxxxxxxx', '703.XXX.XXX-XX'],
    ['vazio (é opcional)', '', null],
  ])('%s é aceito', (_caso, informado, guardado) => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.cadastrar(entrarComo(servico, JULIANA), { ...NOVO, cpfCns: informado })

    expect(resultado).toMatchObject({ ok: true, dados: { cpfCns: guardado } })
  })

  it.each([
    ['CPF completo', '703.456.789-01'],
    ['CPF completo sem pontuação', '70345678901'],
    ['CNS completo', '898 1234 5678 9012'],
    ['mais de três dígitos', '7034.XX.XXX-XX'],
    ['letras', 'abc.XXX.XXX-XX'],
  ])('%s é recusado: o protótipo nunca guarda um documento real', (_caso, informado) => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.cadastrar(entrarComo(servico, JULIANA), { ...NOVO, cpfCns: informado })

    expect(resultado).toMatchObject({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        campos: {
          cpfCns:
            'Informe só os três primeiros dígitos e complete com X (ex.: 703.XXX.XXX-XX ou 898 XXXX XXXX XXXX). O protótipo não guarda CPF/CNS completo.',
        },
      },
    })
  })
})

describe('possível duplicidade do Usuário do SUS', () => {
  const MESMA_PESSOA = { nome: 'maria da silva  santos', dataDeNascimento: '1993-08-21', municipio: 'Fortaleza' }

  it('mesmo nome (sem diferença de maiúsculas e espaços) e mesma data de nascimento: avisa e não cadastra', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.cadastrar(entrarComo(servico, JULIANA), MESMA_PESSOA)

    expect(resultado).toEqual({
      ok: false,
      erro: {
        codigo: 'POSSIVEL_DUPLICIDADE',
        mensagem:
          'Já existe Usuário do SUS com o mesmo nome e data de nascimento: Maria da Silva Santos (US-000101), de Fortaleza. Confira se é a mesma pessoa antes de continuar.',
      },
    })
    expect(servico.usuarioSus.buscar(entrarComo(servico, JULIANA), 'US-000107')).toEqual({ ok: true, dados: [] })
  })

  it('a UBS pode decidir continuar: com a confirmação, cadastra mesmo assim', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.cadastrar(entrarComo(servico, JULIANA), MESMA_PESSOA, {
      confirmarDuplicidade: true,
    })

    expect(resultado).toMatchObject({ ok: true, dados: { identificador: 'US-000107', nome: 'maria da silva santos' } })
  })

  it('homônimo com outra data de nascimento não é duplicidade', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.cadastrar(entrarComo(servico, JULIANA), {
      ...MESMA_PESSOA,
      dataDeNascimento: '2000-01-01',
    })

    expect(resultado.ok).toBe(true)
  })
})

describe('busca do Usuário do SUS', () => {
  const identificadores = (resultado: { ok: boolean; dados?: { identificador: string }[] }) =>
    resultado.ok ? resultado.dados?.map((u) => u.identificador) : resultado

  it('por parte do nome, sem acento nem maiúsculas', () => {
    const servico = criarServicoDeTeste()

    expect(identificadores(servico.usuarioSus.buscar(entrarComo(servico, JULIANA), 'antonio sousa'))).toEqual([
      'US-000102',
    ])
  })

  it('pelo nome, mostrando os homônimos com as datas de nascimento para a UBS escolher', () => {
    const servico = criarServicoDeTeste()

    expect(servico.usuarioSus.buscar(entrarComo(servico, JULIANA), 'Maria da Silva')).toEqual({
      ok: true,
      dados: [
        {
          id: 'usuario-maria-santos',
          identificador: 'US-000101',
          nome: 'Maria da Silva Santos',
          dataDeNascimento: '1993-08-21',
          municipio: 'Fortaleza',
          cpfCns: '703.XXX.XXX-XX',
        },
        {
          id: 'usuario-maria-santos-2',
          identificador: 'US-000106',
          nome: 'Maria da Silva Santos',
          dataDeNascimento: '1987-12-05',
          municipio: 'Caucaia',
          cpfCns: null,
        },
      ],
    })
  })

  it('pela data de nascimento (DD/MM/AAAA)', () => {
    const servico = criarServicoDeTeste()

    expect(identificadores(servico.usuarioSus.buscar(entrarComo(servico, JULIANA), '30/01/1958'))).toEqual([
      'US-000103',
    ])
  })

  it.each(['US-000104', 'us-104', '000104'])('pelo identificador local (%s)', (termo) => {
    const servico = criarServicoDeTeste()

    expect(identificadores(servico.usuarioSus.buscar(entrarComo(servico, JULIANA), termo))).toEqual(['US-000104'])
  })

  it('termo com menos de 2 caracteres não busca', () => {
    const servico = criarServicoDeTeste()

    expect(servico.usuarioSus.buscar(entrarComo(servico, JULIANA), ' m ')).toEqual({ ok: true, dados: [] })
  })

  it('quem foi cadastrado em outra UBS também aparece (cadastro único)', () => {
    const servico = criarServicoDeTeste()
    servico.usuarioSus.cadastrar(entrarComo(servico, 'camila.teixeira@exemplo.org'), NOVO)

    expect(identificadores(servico.usuarioSus.buscar(entrarComo(servico, JULIANA), 'Joana'))).toEqual(['US-000107'])
  })
})

describe('alteração dos dados do Usuário do SUS', () => {
  it('Profissional da UBS corrige os dados; o identificador local não muda', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, 'renato.farias@exemplo.org')

    const resultado = servico.usuarioSus.alterar(sessao, 'usuario-antonio-pereira', {
      nome: 'Antônio de Sousa Pereira',
      dataDeNascimento: '1983-11-02',
      municipio: 'Caucaia',
      cpfCns: '415.XXX.XXX-XX',
    })

    expect(resultado).toEqual({
      ok: true,
      dados: {
        id: 'usuario-antonio-pereira',
        identificador: 'US-000102',
        nome: 'Antônio de Sousa Pereira',
        dataDeNascimento: '1983-11-02',
        municipio: 'Caucaia',
        cpfCns: '415.XXX.XXX-XX',
      },
    })
    expect(servico.usuarioSus.buscar(sessao, 'US-000102')).toMatchObject({ dados: [{ municipio: 'Caucaia' }] })
  })

  it('a alteração recusa CPF/CNS completo', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.alterar(entrarComo(servico, JULIANA), 'usuario-antonio-pereira', {
      nome: 'Antônio Sousa Pereira',
      dataDeNascimento: '1983-11-02',
      municipio: 'Fortaleza',
      cpfCns: '41512345678',
    })

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'CAMPOS_INVALIDOS', campos: { cpfCns: expect.any(String) } } })
  })

  it('alterar para o mesmo nome e data de nascimento de outra pessoa também avisa da duplicidade', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const igualAMaria = { nome: 'Maria da Silva Santos', dataDeNascimento: '1993-08-21', municipio: 'Caucaia' }

    expect(servico.usuarioSus.alterar(sessao, 'usuario-maria-santos-2', igualAMaria)).toMatchObject({
      ok: false,
      erro: { codigo: 'POSSIVEL_DUPLICIDADE' },
    })
    expect(
      servico.usuarioSus.alterar(sessao, 'usuario-maria-santos-2', igualAMaria, { confirmarDuplicidade: true }).ok,
    ).toBe(true)
  })

  it('manter o próprio nome e data de nascimento não é duplicidade', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.usuarioSus.alterar(entrarComo(servico, JULIANA), 'usuario-maria-santos', {
      nome: 'Maria da Silva Santos',
      dataDeNascimento: '1993-08-21',
      municipio: 'Caucaia',
    })

    expect(resultado.ok).toBe(true)
  })

  it('Usuário do SUS inexistente: não encontrado', () => {
    const servico = criarServicoDeTeste()

    expect(servico.usuarioSus.alterar(entrarComo(servico, JULIANA), 'usuario-nao-existe', NOVO)).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('permissões do cadastro do Usuário do SUS', () => {
  it.each([
    ['Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não busca, não cadastra e não altera Usuário do SUS', (_perfil, email) => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, email)
    const semPermissao = { ok: false, erro: { codigo: 'SEM_PERMISSAO' } }

    expect(servico.usuarioSus.buscar(sessao, 'Maria')).toMatchObject(semPermissao)
    expect(servico.usuarioSus.cadastrar(sessao, NOVO)).toMatchObject(semPermissao)
    expect(servico.usuarioSus.alterar(sessao, 'usuario-maria-santos', NOVO)).toMatchObject(semPermissao)
  })

  it('sessão encerrada não cadastra', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    servico.autenticacao.sair(sessao)

    expect(servico.usuarioSus.cadastrar(sessao, NOVO)).toMatchObject({ ok: false, erro: { codigo: 'SESSAO_INVALIDA' } })
  })
})
