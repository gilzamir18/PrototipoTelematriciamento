import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const ADMINISTRADOR = 'marta.ribeiro@exemplo.org'

function comoAdministrador() {
  const servico = criarServicoDeTeste()
  return { servico, sessao: entrarComo(servico, ADMINISTRADOR) }
}

describe('consultar Unidades de Saúde (US 15)', () => {
  it('o Administrador do sistema vê cada UBS e CAPS com o tipo, a Região e o estado', () => {
    const { servico, sessao } = comoAdministrador()

    const resultado = servico.organizacao.listarUnidadesDeSaude(sessao)

    expect(resultado.ok && resultado.dados.map((u) => [u.nome, u.tipoRotulo, u.regiao.nome, u.ativa])).toEqual([
      ['UBS Santa Esperança', 'UBS', 'Região Norte', true],
      ['UBS Centro', 'UBS', 'Região Norte', true],
      ['CAPS Geral Norte', 'CAPS Geral', 'Região Norte', true],
      ['CAPS AD Norte', 'CAPS AD', 'Região Norte', true],
      ['CAPS i Norte', 'CAPS i', 'Região Norte', true],
      ['UBS Terrenos Novos', 'UBS', 'Região Sul', true],
      ['UBS Sinhá Saboia', 'UBS', 'Região Sul', true],
      ['CAPS Geral Sul', 'CAPS Geral', 'Região Sul', true],
      ['CAPS AD Sul', 'CAPS AD', 'Região Sul', true],
      ['CAPS i Sul', 'CAPS i', 'Região Sul', true],
      ['UBS Vila Antiga', 'UBS', 'Região Oeste', false],
      ['CAPS i Vila Nova', 'CAPS i', 'Região Norte', true],
    ])
  })
})

describe('cadastrar Unidade de Saúde (US 15, RN01)', () => {
  it('cadastra uma UBS vinculada a uma Região', () => {
    const { servico, sessao } = comoAdministrador()

    const resultado = servico.organizacao.cadastrarUnidadeDeSaude(sessao, {
      nome: ' UBS Vila Nova ',
      tipo: 'UBS',
      regiaoId: 'regiao-sul',
    })

    expect(resultado).toEqual({
      ok: true,
      dados: {
        id: expect.any(String),
        nome: 'UBS Vila Nova',
        tipo: 'UBS',
        tipoCaps: null,
        tipoRotulo: 'UBS',
        regiao: { id: 'regiao-sul', nome: 'Região Sul', ativa: true },
        ativa: true,
        ultimaAlteracao: { por: 'Marta Ribeiro', em: '2026-04-16T13:00:00.000Z' },
      },
    })
    const regioes = servico.organizacao.listarRegioes(sessao)
    expect(regioes.ok && regioes.dados.find((r) => r.id === 'regiao-sul')?.unidadesAtivas).toBe(6)
  })

  it('cadastra um CAPS com o tipo de CAPS', () => {
    const { servico, sessao } = comoAdministrador()

    const resultado = servico.organizacao.cadastrarUnidadeDeSaude(sessao, {
      nome: 'CAPS AD Leste',
      tipo: 'CAPS',
      tipoCaps: 'AD',
      regiaoId: 'regiao-norte',
    })

    expect(resultado).toMatchObject({ ok: true, dados: { tipo: 'CAPS', tipoCaps: 'AD', tipoRotulo: 'CAPS AD' } })
    const lista = servico.organizacao.listarUnidadesDeSaude(sessao)
    expect(lista.ok && lista.dados.map((u) => u.nome)).toContain('CAPS AD Leste')
  })
})

describe('o cadastro de Unidade de Saúde diz exatamente qual campo falta ou está inválido (US 20, RNF04)', () => {
  it('sem nada preenchido, aponta nome, tipo e Região', () => {
    const { servico, sessao } = comoAdministrador()

    expect(servico.organizacao.cadastrarUnidadeDeSaude(sessao, { nome: ' ', tipo: '', regiaoId: '' })).toEqual({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        mensagem: 'Confira os campos Nome, Tipo e Região.',
        campos: {
          nome: 'Informe o nome da Unidade de Saúde.',
          tipo: 'Escolha o tipo: UBS ou CAPS.',
          regiaoId: 'Escolha a Região.',
        },
      },
    })
  })

  it.each([
    ['tipo que não é UBS nem CAPS', { tipo: 'HOSPITAL' }, { tipo: 'Escolha o tipo: UBS ou CAPS.' }],
    ['CAPS sem tipo de CAPS', { tipo: 'CAPS' }, { tipoCaps: 'Escolha o tipo de CAPS: Geral, AD ou i.' }],
    ['CAPS com tipo de CAPS desconhecido', { tipo: 'CAPS', tipoCaps: 'III' }, { tipoCaps: 'Escolha o tipo de CAPS: Geral, AD ou i.' }],
    ['Região que não existe', { regiaoId: 'regiao-inexistente' }, { regiaoId: 'Escolha uma Região cadastrada.' }],
    ['nome de outra Unidade de Saúde', { nome: 'ubs centro' }, { nome: 'Já existe uma Unidade de Saúde com o nome "UBS Centro".' }],
    ['nome longo demais', { nome: 'U'.repeat(81) }, { nome: 'O nome pode ter até 80 caracteres.' }],
  ])('%s', (_caso, alteracao, campos) => {
    const { servico, sessao } = comoAdministrador()
    const entrada = { nome: 'UBS Vila Nova', tipo: 'UBS', regiaoId: 'regiao-sul', ...alteracao }

    expect(servico.organizacao.cadastrarUnidadeDeSaude(sessao, entrada)).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos },
    })
    const lista = servico.organizacao.listarUnidadesDeSaude(sessao)
    expect(lista.ok && lista.dados).toHaveLength(12)
  })

  it('não vincula a Unidade de Saúde a uma Região inativa', () => {
    const { servico, sessao } = comoAdministrador()
    const leste = servico.organizacao.cadastrarRegiao(sessao, { nome: 'Região Leste' })
    if (!leste.ok) throw new Error(leste.erro.mensagem)
    servico.organizacao.inativarRegiao(sessao, leste.dados.id)

    expect(
      servico.organizacao.cadastrarUnidadeDeSaude(sessao, { nome: 'UBS Vila Nova', tipo: 'UBS', regiaoId: leste.dados.id }),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        mensagem: 'Confira o campo Região.',
        campos: { regiaoId: 'A Região escolhida está inativa. Escolha uma Região ativa.' },
      },
    })
  })
})

describe('alterar Unidade de Saúde (US 15)', () => {
  it('muda o nome e a Região de uma UBS, com quem alterou e quando (RNF06)', () => {
    const { servico, sessao } = comoAdministrador()

    const resultado = servico.organizacao.alterarUnidadeDeSaude(sessao, 'ubs-centro', {
      nome: 'UBS Centro Histórico',
      tipo: 'UBS',
      regiaoId: 'regiao-sul',
    })

    expect(resultado).toMatchObject({
      ok: true,
      dados: {
        id: 'ubs-centro',
        nome: 'UBS Centro Histórico',
        regiao: { id: 'regiao-sul', nome: 'Região Sul' },
        ultimaAlteracao: { por: 'Marta Ribeiro', em: '2026-04-16T13:00:00.000Z' },
      },
    })
    const regioes = servico.organizacao.listarRegioes(sessao)
    expect(regioes.ok && regioes.dados.map((r) => r.unidadesAtivas)).toEqual([5, 6, 0])
  })

  it('muda o tipo de um CAPS', () => {
    const { servico, sessao } = comoAdministrador()

    expect(
      servico.organizacao.alterarUnidadeDeSaude(sessao, 'caps-i-sul', {
        nome: 'CAPS i Sul',
        tipo: 'CAPS',
        tipoCaps: 'GERAL',
        regiaoId: 'regiao-sul',
      }),
    ).toMatchObject({ ok: true, dados: { tipoCaps: 'GERAL', tipoRotulo: 'CAPS Geral' } })
  })

  it('UBS não vira CAPS, nem CAPS vira UBS', () => {
    const { servico, sessao } = comoAdministrador()

    expect(
      servico.organizacao.alterarUnidadeDeSaude(sessao, 'ubs-centro', {
        nome: 'UBS Centro',
        tipo: 'CAPS',
        tipoCaps: 'AD',
        regiaoId: 'regiao-norte',
      }),
    ).toMatchObject({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        campos: { tipo: 'O tipo não muda depois do cadastro. Inative esta Unidade de Saúde e cadastre outra.' },
      },
    })
  })

  it('pode manter o próprio nome, mas não usar o de outra Unidade de Saúde', () => {
    const { servico, sessao } = comoAdministrador()
    const centro = { tipo: 'UBS', regiaoId: 'regiao-norte' }

    expect(servico.organizacao.alterarUnidadeDeSaude(sessao, 'ubs-centro', { ...centro, nome: 'UBS Centro' }).ok).toBe(true)
    expect(
      servico.organizacao.alterarUnidadeDeSaude(sessao, 'ubs-centro', { ...centro, nome: 'UBS Santa Esperança' }),
    ).toMatchObject({
      ok: false,
      erro: { campos: { nome: 'Já existe uma Unidade de Saúde com o nome "UBS Santa Esperança".' } },
    })
  })

  it('Unidade de Saúde inativa de uma Região inativa pode ser corrigida sem sair dela, mas continua inativa', () => {
    const { servico, sessao } = comoAdministrador()

    expect(
      servico.organizacao.alterarUnidadeDeSaude(sessao, 'ubs-vila-antiga', {
        nome: 'UBS Vila Antiga (desativada)',
        tipo: 'UBS',
        regiaoId: 'regiao-oeste',
      }),
    ).toMatchObject({ ok: true, dados: { nome: 'UBS Vila Antiga (desativada)', ativa: false } })
  })

  it('Unidade de Saúde que não existe não é alterada', () => {
    const { servico, sessao } = comoAdministrador()

    expect(
      servico.organizacao.alterarUnidadeDeSaude(sessao, 'ubs-inexistente', { nome: 'UBS X', tipo: 'UBS', regiaoId: 'regiao-sul' }),
    ).toEqual({ ok: false, erro: { codigo: 'NAO_ENCONTRADO', mensagem: 'Unidade de Saúde não encontrada.' } })
  })
})

describe('inativar Unidade de Saúde (US 15, US 18, RN13)', () => {
  it('a Unidade de Saúde inativada continua na consulta, marcada como inativa, e nunca é excluída', () => {
    const { servico, sessao } = comoAdministrador()

    expect(servico.organizacao.inativarUnidadeDeSaude(sessao, 'ubs-centro')).toMatchObject({
      ok: true,
      dados: { id: 'ubs-centro', nome: 'UBS Centro', ativa: false },
    })
    const lista = servico.organizacao.listarUnidadesDeSaude(sessao)
    expect(lista.ok && lista.dados.find((u) => u.id === 'ubs-centro')).toMatchObject({ ativa: false })
    expect(lista.ok && lista.dados).toHaveLength(12)
  })

  it('a Unidade de Saúde inativada sai do panorama da rede', () => {
    const { servico, sessao } = comoAdministrador()

    servico.organizacao.inativarUnidadeDeSaude(sessao, 'caps-ad-norte')

    const panorama = servico.organizacao.panorama(sessao)
    expect(panorama.ok && panorama.dados.regioes[0].caps.map((c) => c.nome)).toEqual(['CAPS Geral Norte', 'CAPS i Norte', 'CAPS i Vila Nova'])
  })

  it('com todas as suas Unidades de Saúde inativadas, a Região pode ser inativada e sai do panorama', () => {
    const { servico, sessao } = comoAdministrador()
    for (const id of ['ubs-terrenos-novos', 'ubs-sinha-saboia', 'caps-geral-sul', 'caps-ad-sul', 'caps-i-sul']) {
      expect(servico.organizacao.inativarUnidadeDeSaude(sessao, id).ok).toBe(true)
    }

    expect(servico.organizacao.inativarRegiao(sessao, 'regiao-sul')).toMatchObject({
      ok: true,
      dados: { ativa: false, unidadesAtivas: 0 },
    })
    const panorama = servico.organizacao.panorama(sessao)
    expect(panorama.ok && panorama.dados.regioes.map((r) => r.nome)).toEqual(['Região Norte'])
  })

  it('Unidade de Saúde já inativa não é inativada de novo', () => {
    const { servico, sessao } = comoAdministrador()
    servico.organizacao.inativarUnidadeDeSaude(sessao, 'ubs-centro')

    expect(servico.organizacao.inativarUnidadeDeSaude(sessao, 'ubs-centro')).toEqual({
      ok: false,
      erro: { codigo: 'JA_INATIVA', mensagem: 'Esta Unidade de Saúde já está inativa.' },
    })
  })

  it('Unidade de Saúde que não existe não é inativada', () => {
    const { servico, sessao } = comoAdministrador()

    expect(servico.organizacao.inativarUnidadeDeSaude(sessao, 'ubs-inexistente')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('só o Administrador do sistema mantém as Unidades de Saúde', () => {
  it.each([
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
  ])('%s não consulta, não cadastra, não altera e não inativa Unidades de Saúde', (_perfil, email) => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, email)
    const semPermissao = { ok: false, erro: { codigo: 'SEM_PERMISSAO' } }
    const ubs = { nome: 'UBS Vila Nova', tipo: 'UBS', regiaoId: 'regiao-sul' }

    expect(servico.organizacao.listarUnidadesDeSaude(sessao)).toMatchObject(semPermissao)
    expect(servico.organizacao.cadastrarUnidadeDeSaude(sessao, ubs)).toMatchObject(semPermissao)
    expect(servico.organizacao.alterarUnidadeDeSaude(sessao, 'ubs-centro', ubs)).toMatchObject(semPermissao)
    expect(servico.organizacao.inativarUnidadeDeSaude(sessao, 'ubs-centro')).toMatchObject(semPermissao)

    const lista = servico.organizacao.listarUnidadesDeSaude(entrarComo(servico, ADMINISTRADOR))
    expect(lista.ok && lista.dados.find((u) => u.id === 'ubs-centro')).toMatchObject({
      nome: 'UBS Centro',
      regiao: { id: 'regiao-norte' },
      ativa: true,
    })
    expect(lista.ok && lista.dados).toHaveLength(12)
  })
})
