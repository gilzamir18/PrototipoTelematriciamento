import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const CAPS_GERAL_NORTE = {
  caps: { id: 'caps-geral-norte', nome: 'CAPS Geral Norte', tipo: 'CAPS Geral' },
  equipe: { id: 'equipe-caps-geral-norte', nome: 'Equipe de matriciamento do CAPS Geral Norte' },
  regiao: { id: 'regiao-norte', nome: 'Região Norte' },
}

describe('minha Equipe (tela inicial "Gestão do matriciamento")', () => {
  it('Profissional de Referência vê o CAPS e a Equipe de matriciamento dele', () => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.minhaEquipe(entrarComo(servico, 'carlos.gomes@exemplo.org'))).toEqual({
      ok: true,
      dados: CAPS_GERAL_NORTE,
    })
  })

  it('Matriciador vê a Equipe de que faz parte e o CAPS dela', () => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.minhaEquipe(entrarComo(servico, 'tiago.rocha@exemplo.org'))).toEqual({
      ok: true,
      dados: CAPS_GERAL_NORTE,
    })
  })

  it.each([
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não abre a Gestão do matriciamento', (_perfil, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.minhaEquipe(entrarComo(servico, email))).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

/** Profissional de Referência do CAPS i Vila Nova, que ainda não tem Equipe (dados de demonstração). */
const REFERENCIA_SEM_EQUIPE = 'sofia.andrade@exemplo.org'
const REFERENCIA_COM_EQUIPE = 'carlos.gomes@exemplo.org'

describe('criar a Equipe de matriciamento (US 25, 26)', () => {
  it('Profissional de Referência cria a Equipe do seu CAPS, que passa a aparecer na Gestão do matriciamento', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, REFERENCIA_SEM_EQUIPE)

    const criada = servico.equipe.criarEquipe(sessao)

    expect(criada).toEqual({
      ok: true,
      dados: { id: expect.any(String), nome: 'Equipe de matriciamento do CAPS i Vila Nova' },
    })
    expect(servico.equipe.minhaEquipe(sessao)).toMatchObject({
      ok: true,
      dados: { caps: { nome: 'CAPS i Vila Nova' }, equipe: criada.ok && criada.dados },
    })
  })

  it('uma segunda Equipe ativa no mesmo CAPS é recusada', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, REFERENCIA_COM_EQUIPE)

    expect(servico.equipe.criarEquipe(sessao)).toMatchObject({
      ok: false,
      erro: {
        codigo: 'EQUIPE_ATIVA_NO_CAPS',
        mensagem: expect.stringContaining('Equipe de matriciamento do CAPS Geral Norte'),
      },
    })
  })

  it('depois de criada, a Equipe do CAPS também não pode ser criada de novo', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, REFERENCIA_SEM_EQUIPE)
    servico.equipe.criarEquipe(sessao)

    expect(servico.equipe.criarEquipe(sessao)).toMatchObject({ ok: false, erro: { codigo: 'EQUIPE_ATIVA_NO_CAPS' } })
  })

  it.each([
    ['Matriciador', 'ana.lima@exemplo.org'],
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não cria Equipe de matriciamento', (_perfil, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.criarEquipe(entrarComo(servico, email))).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

const EQUIPE_GERAL_NORTE = {
  equipe: { id: 'equipe-caps-geral-norte', nome: 'Equipe de matriciamento do CAPS Geral Norte' },
  caps: { id: 'caps-geral-norte', nome: 'CAPS Geral Norte' },
  profissionaisDeReferencia: [
    { contaId: 'conta-carlos-gomes', nome: 'Carlos Gomes', email: 'carlos.gomes@exemplo.org', categoriaProfissional: 'Psicóloga(o)' },
  ],
  matriciadores: [
    { contaId: 'conta-ana-lima', nome: 'Ana Lima', email: 'ana.lima@exemplo.org', categoriaProfissional: 'Psiquiatra' },
    { contaId: 'conta-tiago-rocha', nome: 'Tiago Rocha', email: 'tiago.rocha@exemplo.org', categoriaProfissional: 'Psicóloga(o)' },
  ],
}

describe('composição da Equipe (US 29)', () => {
  it('Matriciador consulta a composição da sua Equipe, com a categoria profissional de cada pessoa', () => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.composicao(entrarComo(servico, 'ana.lima@exemplo.org'))).toMatchObject({
      ok: true,
      dados: EQUIPE_GERAL_NORTE,
    })
  })

  it('Profissional de Referência consulta a composição da Equipe do seu CAPS', () => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.composicao(entrarComo(servico, REFERENCIA_COM_EQUIPE))).toMatchObject({
      ok: true,
      dados: EQUIPE_GERAL_NORTE,
    })
  })

  it('Matriciador de outra Equipe vê só a dele', () => {
    const servico = criarServicoDeTeste()

    const composicao = servico.equipe.composicao(entrarComo(servico, 'fernanda.dias@exemplo.org'))

    expect(composicao).toMatchObject({
      ok: true,
      dados: { equipe: { nome: 'Equipe de matriciamento do CAPS AD Norte' } },
    })
    expect(composicao.ok && composicao.dados.matriciadores.map((m) => m.nome)).toEqual(['Fernanda Dias', 'Gustavo Pires'])
  })

  it('CAPS sem Equipe não tem composição para consultar', () => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.composicao(entrarComo(servico, REFERENCIA_SEM_EQUIPE))).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })

  it.each([
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não consulta a composição de Equipe', (_perfil, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.composicao(entrarComo(servico, email))).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

const NOVO_MATRICIADOR = { nome: 'Bruna Tavares', email: 'bruna.tavares@exemplo.org', categoriaProfissional: 'Assistente social' }

describe('criar a Conta de um Matriciador e adicioná-lo à Equipe (US 27)', () => {
  it('Profissional de Referência cria a Conta, com categoria profissional, e o Matriciador entra na composição', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, REFERENCIA_COM_EQUIPE)

    const criado = servico.equipe.criarMatriciador(sessao, NOVO_MATRICIADOR)

    expect(criado).toMatchObject({ ok: true, dados: { matriciador: NOVO_MATRICIADOR, senhaInicial: 'demo123' } })
    const composicao = servico.equipe.composicao(sessao)
    expect(composicao.ok && composicao.dados.matriciadores.map((m) => [m.nome, m.categoriaProfissional])).toEqual([
      ['Ana Lima', 'Psiquiatra'],
      ['Bruna Tavares', 'Assistente social'],
      ['Tiago Rocha', 'Psicóloga(o)'],
    ])
  })

  it('o novo Matriciador entra com a senha inicial e se vê no CAPS da Equipe', () => {
    const servico = criarServicoDeTeste()
    servico.equipe.criarMatriciador(entrarComo(servico, REFERENCIA_COM_EQUIPE), NOVO_MATRICIADOR)

    const sessao = entrarComo(servico, 'Bruna.Tavares@exemplo.org', 'demo123')

    expect(servico.autenticacao.contaAtual(sessao)).toMatchObject({
      ok: true,
      dados: { perfil: 'MATRICIADOR', categoriaProfissional: 'Assistente social', unidade: { nome: 'CAPS Geral Norte' } },
    })
  })

  it('na Equipe recém-criada, o primeiro Matriciador entra na composição', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, REFERENCIA_SEM_EQUIPE)
    servico.equipe.criarEquipe(sessao)

    servico.equipe.criarMatriciador(sessao, NOVO_MATRICIADOR)

    expect(servico.equipe.composicao(sessao)).toMatchObject({
      ok: true,
      dados: {
        caps: { nome: 'CAPS i Vila Nova' },
        profissionaisDeReferencia: [{ nome: 'Sofia Andrade' }],
        matriciadores: [{ nome: 'Bruna Tavares' }],
      },
    })
  })

  it('é recusado o e-mail já usado por outra Conta, sem diferença de maiúsculas', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.equipe.criarMatriciador(entrarComo(servico, REFERENCIA_COM_EQUIPE), {
      ...NOVO_MATRICIADOR,
      email: ' Juliana.Souza@exemplo.org ',
    })

    expect(resultado).toMatchObject({
      ok: false,
      erro: { codigo: 'EMAIL_EM_USO', campos: { email: 'Já existe uma Conta com este e-mail.' } },
    })
  })

  it('diz qual campo falta ou está inválido', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.equipe.criarMatriciador(entrarComo(servico, REFERENCIA_COM_EQUIPE), {
      nome: '  ',
      email: 'bruna.tavares',
      categoriaProfissional: 'Astróloga',
    })

    expect(resultado).toMatchObject({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        campos: {
          nome: 'Informe o nome.',
          email: 'Informe um e-mail válido, como nome@exemplo.org.',
          categoriaProfissional: 'Escolha a categoria profissional da lista.',
        },
      },
    })
  })

  it('sem Equipe no CAPS, não há onde adicionar o Matriciador', () => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.criarMatriciador(entrarComo(servico, REFERENCIA_SEM_EQUIPE), NOVO_MATRICIADOR)).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })

  it.each([
    ['Matriciador', 'ana.lima@exemplo.org'],
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não cria Conta de Matriciador', (_perfil, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.criarMatriciador(entrarComo(servico, email), NOVO_MATRICIADOR)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

describe('remover um Matriciador da Equipe (US 28)', () => {
  it('o Matriciador sai da composição e passa a constar como removido, com a data', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, REFERENCIA_COM_EQUIPE)

    expect(servico.equipe.removerMatriciador(sessao, 'conta-tiago-rocha')).toEqual({ ok: true, dados: null })

    const composicao = servico.equipe.composicao(sessao)
    expect(composicao.ok && composicao.dados.matriciadores.map((m) => m.nome)).toEqual(['Ana Lima'])
    expect(composicao.ok && composicao.dados.removidos).toContainEqual({
      contaId: 'conta-tiago-rocha',
      nome: 'Tiago Rocha',
      email: 'tiago.rocha@exemplo.org',
      categoriaProfissional: 'Psicóloga(o)',
      motivo: 'Removido(a) da Equipe de matriciamento do CAPS Geral Norte em 16/04/2026.',
    })
  })

  it('a Conta não é apagada: fica inativada, com o motivo, e o e-mail continua ocupado', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, REFERENCIA_COM_EQUIPE)
    const sessaoDoRemovido = entrarComo(servico, 'tiago.rocha@exemplo.org')

    servico.equipe.removerMatriciador(sessao, 'conta-tiago-rocha')

    expect(servico.autenticacao.entrar({ email: 'tiago.rocha@exemplo.org', senha: 'demo123' })).toMatchObject({
      ok: false,
      erro: { codigo: 'CONTA_INATIVA', mensagem: expect.stringContaining('Removido(a) da Equipe de matriciamento') },
    })
    expect(servico.equipe.composicao(sessaoDoRemovido)).toMatchObject({ ok: false, erro: { codigo: 'SESSAO_INVALIDA' } })
    expect(
      servico.equipe.criarMatriciador(sessao, { ...NOVO_MATRICIADOR, email: 'tiago.rocha@exemplo.org' }),
    ).toMatchObject({ ok: false, erro: { codigo: 'EMAIL_EM_USO' } })
  })

  it('os dados de demonstração já trazem uma Matriciadora removida da Equipe do CAPS Geral Norte', () => {
    const servico = criarServicoDeTeste()

    const composicao = servico.equipe.composicao(entrarComo(servico, REFERENCIA_COM_EQUIPE))

    expect(composicao.ok && composicao.dados.removidos.map((m) => [m.nome, m.categoriaProfissional])).toEqual([
      ['Mariana Costa', 'Assistente social'],
    ])
  })

  it('Profissional de Referência não remove Matriciador de outra Equipe', () => {
    const servico = criarServicoDeTeste()

    expect(
      servico.equipe.removerMatriciador(entrarComo(servico, REFERENCIA_COM_EQUIPE), 'conta-fernanda-dias'),
    ).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })

  it.each([
    ['uma Conta que não é de Matriciador', 'conta-carlos-gomes'],
    ['um Matriciador já removido', 'conta-mariana-costa'],
    ['uma Conta que não existe', 'conta-ninguem'],
  ])('não há o que remover para %s', (_caso, contaId) => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.removerMatriciador(entrarComo(servico, REFERENCIA_COM_EQUIPE), contaId)).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })

  it.each([
    ['Matriciador', 'ana.lima@exemplo.org'],
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não remove Matriciador', (_perfil, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.equipe.removerMatriciador(entrarComo(servico, email), 'conta-tiago-rocha')).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})
