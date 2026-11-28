import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo, SENHA_DEMO } from '@/servico/nucleo/servico-de-teste'
import type { CamposDaConta } from '@/servico/contas/area'

const ADMINISTRADOR = 'marta.ribeiro@exemplo.org'

const NOVA_UBS = {
  perfil: 'PROFISSIONAL_UBS',
  nome: 'Clara Nunes',
  email: 'clara.nunes@exemplo.org',
  categoriaProfissional: 'Enfermeira(o)',
  ubsId: 'ubs-centro',
  esfId: 'esf-buriti',
} as const

describe('cadastrar Conta', () => {
  it('Administrador cadastra Conta de Profissional da UBS com UBS, eSF e categoria profissional', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, ADMINISTRADOR)

    const resultado = servico.contas.cadastrar(sessao, NOVA_UBS)

    expect(resultado).toMatchObject({
      ok: true,
      dados: {
        nome: 'Clara Nunes',
        perfilRotulo: 'Profissional da UBS',
        categoriaProfissional: 'Enfermeira(o)',
        vinculo: 'UBS Centro · eSF Buriti',
        ativa: true,
      },
    })
    const novaSessao = entrarComo(servico, 'clara.nunes@exemplo.org', SENHA_DEMO)
    expect(servico.organizacao.minhaUbs(novaSessao)).toMatchObject({
      ok: true,
      dados: { ubs: { id: 'ubs-centro' }, esf: { id: 'esf-buriti' } },
    })
  })
})

const CONTA = (perfil: string, vinculo: Record<string, string> = {}) => ({
  perfil,
  nome: 'Clara Nunes',
  email: 'clara.nunes@exemplo.org',
  categoriaProfissional: 'Psicóloga(o)',
  ...vinculo,
}) as CamposDaConta

const COORDENADOR = 'paulo.mendes@exemplo.org'
const REFERENCIA = 'carlos.gomes@exemplo.org'

describe('quem cria cada Perfil', () => {
  it.each([
    ['Administrador do sistema', ADMINISTRADOR, CONTA('PROFISSIONAL_UBS', { ubsId: 'ubs-centro', esfId: 'esf-buriti' })],
    ['Administrador do sistema', ADMINISTRADOR, CONTA('COORDENADOR_RAPS')],
    ['Coordenador da RAPS', COORDENADOR, CONTA('PROFISSIONAL_REFERENCIA', { capsId: 'caps-ad-sul' })],
    ['Profissional de Referência', REFERENCIA, CONTA('MATRICIADOR')],
  ])('%s cadastra Conta de %s', (_quem, email, entrada) => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, email), entrada)

    expect(resultado).toMatchObject({ ok: true, dados: { perfil: entrada.perfil, ativa: true } })
  })

  it.each([
    ['Coordenador da RAPS', COORDENADOR, CONTA('PROFISSIONAL_UBS', { ubsId: 'ubs-centro', esfId: 'esf-buriti' })],
    ['Coordenador da RAPS', COORDENADOR, CONTA('COORDENADOR_RAPS')],
    ['Administrador do sistema', ADMINISTRADOR, CONTA('PROFISSIONAL_REFERENCIA', { capsId: 'caps-ad-sul' })],
    ['Administrador do sistema', ADMINISTRADOR, CONTA('MATRICIADOR', { equipeId: 'equipe-caps-geral-norte' })],
    ['Administrador do sistema', ADMINISTRADOR, CONTA('ADMINISTRADOR')],
    ['Profissional de Referência', REFERENCIA, CONTA('PROFISSIONAL_REFERENCIA', { capsId: 'caps-ad-sul' })],
  ])('%s não cadastra Conta de %s', (_quem, email, entrada) => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, email), entrada)

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })

  it.each([
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
  ])('%s não cadastra Contas', (_perfil, email) => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, email), CONTA('COORDENADOR_RAPS'))

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })

  it('a mensagem de recusa diz quem mantém aquele Perfil', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, ADMINISTRADOR), CONTA('PROFISSIONAL_REFERENCIA', { capsId: 'caps-ad-sul' }))

    expect(resultado).toMatchObject({
      ok: false,
      erro: { mensagem: 'Sem permissão: Contas de Profissional de Referência são mantidas pelo Coordenador da RAPS.' },
    })
  })

  it('Profissional de Referência não cadastra Matriciador na Equipe de outro CAPS', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(
      entrarComo(servico, REFERENCIA),
      CONTA('MATRICIADOR', { equipeId: 'equipe-caps-ad-norte' }),
    )

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })

  it('o Matriciador cadastrado pelo Profissional de Referência entra na Equipe do CAPS dele', () => {
    const servico = criarServicoDeTeste()
    servico.contas.cadastrar(entrarComo(servico, REFERENCIA), CONTA('MATRICIADOR'))

    const novaSessao = entrarComo(servico, 'clara.nunes@exemplo.org')

    expect(servico.equipe.minhaEquipe(novaSessao)).toMatchObject({ ok: true, dados: { equipe: { id: 'equipe-caps-geral-norte' } } })
  })
})

describe('campos da Conta', () => {
  it('e-mail já usado por outra Conta é recusado, sem diferença de maiúsculas', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, ADMINISTRADOR), {
      ...NOVA_UBS,
      email: ' Juliana.Souza@exemplo.org ',
    })

    expect(resultado).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { email: 'Já existe uma Conta com este e-mail. Use outro e-mail.' } },
    })
  })

  it('e-mail de Conta inativada também não pode ser reaproveitado', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, ADMINISTRADOR), {
      ...NOVA_UBS,
      email: 'roberto.alves@exemplo.org',
    })

    expect(resultado).toMatchObject({ ok: false, erro: { campos: { email: expect.stringContaining('Já existe') } } })
  })

  it('a mensagem diz exatamente quais campos faltam (RNF04)', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, ADMINISTRADOR), {
      perfil: 'PROFISSIONAL_UBS',
      nome: ' ',
      email: 'clara',
      categoriaProfissional: '',
    })

    expect(resultado).toEqual({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        mensagem: 'Não foi possível cadastrar a Conta. Revise: Nome, E-mail, Categoria profissional, UBS, eSF.',
        campos: {
          nome: 'Informe o nome.',
          email: 'Informe um e-mail válido, como nome@exemplo.org.',
          categoriaProfissional: 'Escolha a categoria profissional.',
          ubsId: 'Escolha a UBS.',
          esfId: 'Escolha a eSF.',
        },
      },
    })
  })

  it('categoria profissional fora da lista fixa é recusada', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, ADMINISTRADOR), {
      ...NOVA_UBS,
      categoriaProfissional: 'Nutricionista',
    })

    expect(resultado).toMatchObject({
      ok: false,
      erro: { campos: { categoriaProfissional: 'Escolha uma categoria profissional da lista.' } },
    })
  })

  it('a eSF precisa ser da UBS escolhida', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, ADMINISTRADOR), { ...NOVA_UBS, esfId: 'esf-ipe' })

    expect(resultado).toMatchObject({ ok: false, erro: { campos: { esfId: 'Escolha uma eSF da UBS escolhida.' } } })
  })

  it('o Profissional de Referência precisa de um CAPS, não de uma UBS', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(
      entrarComo(servico, COORDENADOR),
      CONTA('PROFISSIONAL_REFERENCIA', { capsId: 'ubs-centro' }),
    )

    expect(resultado).toMatchObject({ ok: false, erro: { campos: { capsId: 'Escolha um CAPS ativo da lista.' } } })
  })

  it('sem Perfil escolhido, pede o Perfil', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.cadastrar(entrarComo(servico, ADMINISTRADOR), CONTA(''))

    expect(resultado).toMatchObject({ ok: false, erro: { campos: { perfil: 'Escolha o Perfil.' } } })
  })
})

describe('Contas que cada Perfil mantém', () => {
  it('Administrador vê as Contas de Profissional da UBS e de Coordenador da RAPS, com vínculo', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.listar(entrarComo(servico, ADMINISTRADOR))
    if (!resultado.ok) throw new Error(resultado.erro.mensagem)

    expect(new Set(resultado.dados.map((conta) => conta.perfil))).toEqual(new Set(['PROFISSIONAL_UBS', 'COORDENADOR_RAPS']))
    expect(resultado.dados.find((conta) => conta.nome === 'Juliana Souza')).toMatchObject({
      email: 'juliana.souza@exemplo.org',
      categoriaProfissional: 'Enfermeira(o)',
      vinculo: 'UBS Santa Esperança · eSF Ipê',
      ativa: true,
    })
    expect(resultado.dados.find((conta) => conta.nome === 'Roberto Alves')).toMatchObject({
      ativa: false,
      motivoInativacao: 'Profissional transferido para outro município.',
    })
  })

  it('Coordenador da RAPS vê os Profissionais de Referência de todos os CAPS', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.listar(entrarComo(servico, COORDENADOR))
    if (!resultado.ok) throw new Error(resultado.erro.mensagem)

    expect(resultado.dados.every((conta) => conta.perfil === 'PROFISSIONAL_REFERENCIA')).toBe(true)
    expect(resultado.dados.find((conta) => conta.nome === 'Carlos Gomes')?.vinculo).toBe('CAPS Geral Norte')
    expect(resultado.dados.filter((conta) => conta.ativa)).toHaveLength(6)
  })

  it('Profissional de Referência vê só os Matriciadores da Equipe do seu CAPS', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.listar(entrarComo(servico, REFERENCIA))

    expect(resultado).toMatchObject({ ok: true })
    expect(resultado.ok && resultado.dados.map((conta) => conta.nome)).toEqual(['Ana Lima', 'Tiago Rocha'])
  })

  it('a lista não expõe a senha', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.listar(entrarComo(servico, ADMINISTRADOR))

    expect(JSON.stringify(resultado)).not.toContain('demo123')
  })

  it.each([
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
  ])('%s não abre a lista de Contas', (_perfil, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.contas.listar(entrarComo(servico, email))).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })
})

describe('alterar Conta', () => {
  it('Administrador altera nome, categoria e e-mail de um Coordenador da RAPS; o Perfil não muda', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, ADMINISTRADOR)

    const resultado = servico.contas.alterar(sessao, 'conta-paulo-mendes', {
      perfil: 'ADMINISTRADOR',
      nome: 'Paulo Mendes Filho',
      email: 'paulo.filho@exemplo.org',
      categoriaProfissional: 'Assistente social',
    })

    expect(resultado).toMatchObject({
      ok: true,
      dados: { nome: 'Paulo Mendes Filho', email: 'paulo.filho@exemplo.org', perfil: 'COORDENADOR_RAPS', categoriaProfissional: 'Assistente social' },
    })
    expect(entrarComo(servico, 'paulo.filho@exemplo.org')).toBeTruthy()
  })

  it('manter o próprio e-mail ao alterar não conta como e-mail repetido', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.alterar(entrarComo(servico, COORDENADOR), 'conta-carlos-gomes', {
      perfil: 'PROFISSIONAL_REFERENCIA',
      nome: 'Carlos Gomes',
      email: 'carlos.gomes@exemplo.org',
      categoriaProfissional: 'Psicóloga(o)',
      capsId: 'caps-ad-norte',
    })

    expect(resultado).toMatchObject({ ok: true, dados: { vinculo: 'CAPS AD Norte' } })
  })

  it('trocar para um e-mail de outra Conta é recusado', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.alterar(entrarComo(servico, COORDENADOR), 'conta-carlos-gomes', {
      perfil: 'PROFISSIONAL_REFERENCIA',
      nome: 'Carlos Gomes',
      email: 'helena.vasconcelos@exemplo.org',
      categoriaProfissional: 'Psicóloga(o)',
      capsId: 'caps-geral-norte',
    })

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'CAMPOS_INVALIDOS', campos: { email: expect.any(String) } } })
  })

  it('Coordenador da RAPS não altera Conta de Profissional da UBS', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.alterar(entrarComo(servico, COORDENADOR), 'conta-juliana-souza', {
      ...NOVA_UBS,
    })

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })

  it('Conta inexistente não é encontrada', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.alterar(entrarComo(servico, ADMINISTRADOR), 'conta-ninguem', { ...NOVA_UBS })

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } })
  })

  it('Conta inativada não é alterada', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.alterar(entrarComo(servico, ADMINISTRADOR), 'conta-roberto-alves', { ...NOVA_UBS })

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'CONTA_INATIVA' } })
  })
})

describe('inativar Conta', () => {
  it('Coordenador da RAPS inativa um Profissional de Referência, que não entra mais e vê o motivo', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.inativar(entrarComo(servico, COORDENADOR), 'conta-carlos-gomes', {
      motivo: 'Deixou a coordenação do CAPS.',
    })

    expect(resultado).toMatchObject({ ok: true, dados: { ativa: false, motivoInativacao: 'Deixou a coordenação do CAPS.' } })
    expect(servico.autenticacao.entrar({ email: 'carlos.gomes@exemplo.org', senha: SENHA_DEMO })).toEqual({
      ok: false,
      erro: { codigo: 'CONTA_INATIVA', mensagem: 'Esta Conta foi inativada e não pode entrar. Motivo: Deixou a coordenação do CAPS.' },
    })
  })

  it('a sessão aberta da Conta inativada deixa de valer', () => {
    const servico = criarServicoDeTeste()
    const sessaoDoCoordenador = entrarComo(servico, COORDENADOR)

    servico.contas.inativar(entrarComo(servico, ADMINISTRADOR), 'conta-paulo-mendes', { motivo: 'Fim do mandato.' })

    expect(servico.contas.listar(sessaoDoCoordenador)).toMatchObject({ ok: false, erro: { codigo: 'SESSAO_INVALIDA' } })
  })

  it('a Conta inativada continua na lista, nunca é excluída', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, ADMINISTRADOR)

    servico.contas.inativar(sessao, 'conta-juliana-souza', { motivo: 'Licença prolongada.' })

    const lista = servico.contas.listar(sessao)
    expect(lista.ok && lista.dados.find((conta) => conta.id === 'conta-juliana-souza')).toMatchObject({ ativa: false })
  })

  it('o motivo é obrigatório', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.inativar(entrarComo(servico, ADMINISTRADOR), 'conta-juliana-souza', { motivo: '  ' })

    expect(resultado).toMatchObject({
      ok: false,
      erro: { codigo: 'CAMPOS_INVALIDOS', campos: { motivo: 'Informe o motivo da inativação.' } },
    })
  })

  it('Conta já inativada não é inativada de novo', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.inativar(entrarComo(servico, ADMINISTRADOR), 'conta-roberto-alves', { motivo: 'De novo.' })

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'CONTA_INATIVA' } })
  })

  it.each([
    ['Administrador do sistema', ADMINISTRADOR, 'conta-carlos-gomes'],
    ['Coordenador da RAPS', COORDENADOR, 'conta-paulo-mendes'],
    ['Coordenador da RAPS', COORDENADOR, 'conta-marta-ribeiro'],
    ['Profissional de Referência', REFERENCIA, 'conta-fernanda-dias'],
    ['Profissional da UBS', 'juliana.souza@exemplo.org', 'conta-renato-farias'],
  ])('%s não inativa %s', (_quem, email, contaId) => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.inativar(entrarComo(servico, email), contaId, { motivo: 'Teste.' })

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })
})

describe('opções do formulário de Conta', () => {
  it('Administrador escolhe entre Profissional da UBS e Coordenador da RAPS, e as UBS trazem as suas eSF', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.opcoesDoFormulario(entrarComo(servico, ADMINISTRADOR))
    if (!resultado.ok) throw new Error(resultado.erro.mensagem)

    expect(resultado.dados.perfis).toEqual([
      { perfil: 'PROFISSIONAL_UBS', rotulo: 'Profissional da UBS' },
      { perfil: 'COORDENADOR_RAPS', rotulo: 'Coordenador da RAPS' },
    ])
    expect(resultado.dados.categorias).toEqual([
      'Enfermeira(o)', 'Médica(o)', 'ACS', 'Psiquiatra', 'Psicóloga(o)', 'Assistente social', 'Terapeuta ocupacional', 'Gestor(a)', 'Outra',
    ])
    expect(resultado.dados.ubs.find((ubs) => ubs.id === 'ubs-centro')).toEqual({
      id: 'ubs-centro',
      nome: 'UBS Centro',
      regiao: 'Região Norte',
      esf: [
        { id: 'esf-aroeira', nome: 'eSF Aroeira' },
        { id: 'esf-buriti', nome: 'eSF Buriti' },
      ],
    })
    expect(resultado.dados.ubs).toHaveLength(4)
    expect(resultado.dados.caps).toEqual([])
  })

  it('Coordenador da RAPS escolhe o CAPS do Profissional de Referência entre os 6 CAPS', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.opcoesDoFormulario(entrarComo(servico, COORDENADOR))
    if (!resultado.ok) throw new Error(resultado.erro.mensagem)

    expect(resultado.dados.perfis).toEqual([{ perfil: 'PROFISSIONAL_REFERENCIA', rotulo: 'Profissional de Referência' }])
    expect(resultado.dados.caps).toHaveLength(6)
    expect(resultado.dados.caps[0]).toEqual({ id: 'caps-geral-norte', nome: 'CAPS Geral Norte', regiao: 'Região Norte' })
    expect(resultado.dados.ubs).toEqual([])
  })

  it('Profissional da UBS não abre o formulário de Conta', () => {
    const servico = criarServicoDeTeste()

    expect(servico.contas.opcoesDoFormulario(entrarComo(servico, 'juliana.souza@exemplo.org'))).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

describe('dados de demonstração das Contas', () => {
  it.each([
    { quem: 'Administrador do sistema', email: ADMINISTRADOR, perfil: 'COORDENADOR_RAPS' },
    { quem: 'Administrador do sistema', email: ADMINISTRADOR, perfil: 'PROFISSIONAL_UBS' },
    { quem: 'Coordenador da RAPS', email: COORDENADOR, perfil: 'PROFISSIONAL_REFERENCIA' },
  ])('$quem já encontra uma Conta inativada de $perfil, com motivo', ({ email, perfil }) => {
    const servico = criarServicoDeTeste()

    const resultado = servico.contas.listar(entrarComo(servico, email))

    const inativadas = resultado.ok ? resultado.dados.filter((conta) => conta.perfil === perfil && !conta.ativa) : []
    expect(inativadas.length).toBeGreaterThan(0)
    expect(inativadas.every((conta) => conta.motivoInativacao)).toBe(true)
  })
})
