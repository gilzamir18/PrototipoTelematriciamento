import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const ADMINISTRADOR = 'marta.ribeiro@exemplo.org'

function comoAdministrador() {
  const servico = criarServicoDeTeste()
  return { servico, sessao: entrarComo(servico, ADMINISTRADOR) }
}

describe('consultar Regiões (US 14)', () => {
  it('o Administrador do sistema vê as Regiões com o estado e quantas Unidades de Saúde ativas cada uma tem', () => {
    const { servico, sessao } = comoAdministrador()

    const resultado = servico.organizacao.listarRegioes(sessao)

    expect(resultado.ok && resultado.dados.map((r) => [r.nome, r.ativa, r.unidadesAtivas])).toEqual([
      ['Região Norte', true, 5],
      ['Região Sul', true, 5],
      ['Região Oeste', false, 0],
    ])
  })
})

describe('cadastrar Região (US 14)', () => {
  it('a Região cadastrada aparece ativa e sem Unidades de Saúde', () => {
    const { servico, sessao } = comoAdministrador()

    const resultado = servico.organizacao.cadastrarRegiao(sessao, { nome: '  Região Leste ' })

    expect(resultado).toMatchObject({ ok: true, dados: { nome: 'Região Leste', ativa: true, unidadesAtivas: 0 } })
    const lista = servico.organizacao.listarRegioes(sessao)
    expect(lista.ok && lista.dados.map((r) => r.nome)).toEqual(['Região Norte', 'Região Sul', 'Região Oeste', 'Região Leste'])
  })

  it.each([
    ['vazio', '   ', 'Informe o nome da Região.'],
    ['repetido, mesmo com outra caixa', 'região norte', 'Já existe uma Região com o nome "Região Norte".'],
    ['longo demais', 'R'.repeat(81), 'O nome pode ter até 80 caracteres.'],
  ])('nome %s é recusado com a mensagem do campo (RNF04)', (_caso, nome, mensagem) => {
    const { servico, sessao } = comoAdministrador()

    expect(servico.organizacao.cadastrarRegiao(sessao, { nome })).toEqual({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', mensagem: 'Confira o campo Nome.', campos: { nome: mensagem } },
    })
    const lista = servico.organizacao.listarRegioes(sessao)
    expect(lista.ok && lista.dados).toHaveLength(3)
  })
})

describe('alterar Região (US 14)', () => {
  it('o novo nome aparece na consulta, com quem alterou e quando (RNF06)', () => {
    const { servico, sessao } = comoAdministrador()

    const resultado = servico.organizacao.alterarRegiao(sessao, 'regiao-sul', { nome: 'Região Sul-Sudeste' })

    expect(resultado).toEqual({
      ok: true,
      dados: {
        id: 'regiao-sul',
        nome: 'Região Sul-Sudeste',
        ativa: true,
        unidadesAtivas: 5,
        ultimaAlteracao: { por: 'Marta Ribeiro', em: '2026-04-16T13:00:00.000Z' },
      },
    })
    const lista = servico.organizacao.listarRegioes(sessao)
    expect(lista.ok && lista.dados.map((r) => r.nome)).toEqual(['Região Norte', 'Região Sul-Sudeste', 'Região Oeste'])
  })

  it('pode manter o próprio nome, mudando só a caixa', () => {
    const { servico, sessao } = comoAdministrador()

    expect(servico.organizacao.alterarRegiao(sessao, 'regiao-sul', { nome: 'REGIÃO SUL' })).toMatchObject({
      ok: true,
      dados: { nome: 'REGIÃO SUL' },
    })
  })

  it('não aceita o nome de outra Região', () => {
    const { servico, sessao } = comoAdministrador()

    expect(servico.organizacao.alterarRegiao(sessao, 'regiao-sul', { nome: 'Região Norte' })).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { nome: 'Já existe uma Região com o nome "Região Norte".' } },
    })
  })

  it('Região que não existe não é alterada', () => {
    const { servico, sessao } = comoAdministrador()

    expect(servico.organizacao.alterarRegiao(sessao, 'regiao-inexistente', { nome: 'Região Leste' })).toEqual({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO', mensagem: 'Região não encontrada.' },
    })
  })
})

describe('inativar Região (US 14, RN13)', () => {
  it('a Região inativada continua na consulta, marcada como inativa, e nunca é excluída', () => {
    const { servico, sessao } = comoAdministrador()
    const leste = servico.organizacao.cadastrarRegiao(sessao, { nome: 'Região Leste' })
    if (!leste.ok) throw new Error(leste.erro.mensagem)

    expect(servico.organizacao.inativarRegiao(sessao, leste.dados.id)).toMatchObject({
      ok: true,
      dados: { nome: 'Região Leste', ativa: false },
    })
    const lista = servico.organizacao.listarRegioes(sessao)
    expect(lista.ok && lista.dados.map((r) => [r.nome, r.ativa])).toEqual([
      ['Região Norte', true],
      ['Região Sul', true],
      ['Região Oeste', false],
      ['Região Leste', false],
    ])
  })

  it('Região com Unidades de Saúde ativas não é inativada antes de elas serem inativadas', () => {
    const { servico, sessao } = comoAdministrador()

    expect(servico.organizacao.inativarRegiao(sessao, 'regiao-norte')).toEqual({
      ok: false,
      erro: {
        codigo: 'REGIAO_COM_UNIDADES_ATIVAS',
        mensagem:
          'Região Norte ainda tem 5 Unidades de Saúde ativas. Inative ou mude de Região essas Unidades de Saúde antes de inativar a Região.',
      },
    })
  })

  it('Região já inativa não é inativada de novo', () => {
    const { servico, sessao } = comoAdministrador()
    const leste = servico.organizacao.cadastrarRegiao(sessao, { nome: 'Região Leste' })
    if (!leste.ok) throw new Error(leste.erro.mensagem)
    servico.organizacao.inativarRegiao(sessao, leste.dados.id)

    expect(servico.organizacao.inativarRegiao(sessao, leste.dados.id)).toEqual({
      ok: false,
      erro: { codigo: 'JA_INATIVA', mensagem: 'Região Leste já está inativa.' },
    })
  })
})

describe('só o Administrador do sistema mantém as Regiões', () => {
  const OUTROS_PERFIS = [
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
  ]

  it.each(OUTROS_PERFIS)('%s não consulta, não cadastra, não altera e não inativa Regiões', (_perfil, email) => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, email)
    const semPermissao = { ok: false, erro: { codigo: 'SEM_PERMISSAO' } }

    expect(servico.organizacao.listarRegioes(sessao)).toMatchObject(semPermissao)
    expect(servico.organizacao.cadastrarRegiao(sessao, { nome: 'Região Leste' })).toMatchObject(semPermissao)
    expect(servico.organizacao.alterarRegiao(sessao, 'regiao-sul', { nome: 'Região X' })).toMatchObject(semPermissao)
    expect(servico.organizacao.inativarRegiao(sessao, 'regiao-sul')).toMatchObject(semPermissao)

    const lista = servico.organizacao.listarRegioes(entrarComo(servico, ADMINISTRADOR))
    expect(lista.ok && lista.dados.map((r) => [r.nome, r.ativa])).toEqual([
      ['Região Norte', true],
      ['Região Sul', true],
      ['Região Oeste', false],
    ])
  })

  it('depois de Sair, a sessão não mantém mais as Regiões', () => {
    const { servico, sessao } = comoAdministrador()
    servico.autenticacao.sair(sessao)

    expect(servico.organizacao.cadastrarRegiao(sessao, { nome: 'Região Leste' })).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })
})

describe('dados de demonstração dos cadastros', () => {
  it('trazem uma Região inativada, com a sua UBS também inativada, para mostrar que nada é excluído (RN13)', () => {
    const { servico, sessao } = comoAdministrador()

    const regioes = servico.organizacao.listarRegioes(sessao)
    const unidades = servico.organizacao.listarUnidadesDeSaude(sessao)

    expect(regioes.ok && regioes.dados.filter((r) => !r.ativa)).toEqual([
      {
        id: 'regiao-oeste',
        nome: 'Região Oeste',
        ativa: false,
        unidadesAtivas: 0,
        ultimaAlteracao: { por: 'Marta Ribeiro', em: '2026-03-17T13:00:00.000Z' },
      },
    ])
    expect(unidades.ok && unidades.dados.filter((u) => !u.ativa).map((u) => [u.nome, u.regiao.nome])).toEqual([
      ['UBS Vila Antiga', 'Região Oeste'],
    ])
  })
})
