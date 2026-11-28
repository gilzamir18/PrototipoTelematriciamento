import { describe, expect, it } from 'vitest'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import { criarServicoDeTeste, entrarComo, SENHA_DEMO } from '@/servico/nucleo/servico-de-teste'

describe('autenticação', () => {
  it('Conta entra com e-mail e senha e é identificada por nome, categoria profissional e Unidade de Saúde', () => {
    const servico = criarServicoDeTeste()

    const sessao = entrarComo(servico, 'juliana.souza@exemplo.org')

    expect(servico.autenticacao.contaAtual(sessao)).toEqual({
      ok: true,
      dados: {
        id: 'conta-juliana-souza',
        nome: 'Juliana Souza',
        email: 'juliana.souza@exemplo.org',
        perfil: 'PROFISSIONAL_UBS',
        perfilRotulo: 'Profissional da UBS',
        categoriaProfissional: 'Enfermeira(o)',
        unidade: { id: 'ubs-santa-esperanca', nome: 'UBS Santa Esperança', tipo: 'UBS' },
      },
    })
  })
})

describe('login recusado', () => {
  const MENSAGEM = 'E-mail ou senha incorretos. Confira os dois e tente de novo.'

  it('senha errada não entra e não revela se o e-mail existe', () => {
    const servico = criarServicoDeTeste()

    expect(servico.autenticacao.entrar({ email: 'juliana.souza@exemplo.org', senha: 'errada' })).toEqual({
      ok: false,
      erro: { codigo: 'CREDENCIAIS_INVALIDAS', mensagem: MENSAGEM },
    })
  })

  it('e-mail desconhecido recebe a mesma mensagem da senha errada', () => {
    const servico = criarServicoDeTeste()

    expect(servico.autenticacao.entrar({ email: 'ninguem@exemplo.org', senha: SENHA_DEMO })).toEqual({
      ok: false,
      erro: { codigo: 'CREDENCIAIS_INVALIDAS', mensagem: MENSAGEM },
    })
  })

  it('e-mail é aceito sem diferenciar maiúsculas e com espaços nas pontas', () => {
    const servico = criarServicoDeTeste()

    expect(servico.autenticacao.entrar({ email: '  Juliana.Souza@Exemplo.org ', senha: SENHA_DEMO }).ok).toBe(true)
  })

  it('campos vazios dizem exatamente o que falta', () => {
    const servico = criarServicoDeTeste()

    expect(servico.autenticacao.entrar({ email: ' ', senha: '' })).toEqual({
      ok: false,
      erro: {
        codigo: 'CAMPOS_INVALIDOS',
        mensagem: 'Preencha o e-mail e a senha para entrar.',
        campos: { email: 'Informe o e-mail.', senha: 'Informe a senha.' },
      },
    })
  })

  it('Conta inativada é impedida de entrar e vê o motivo', () => {
    const servico = criarServicoDeTeste()

    expect(servico.autenticacao.entrar({ email: 'roberto.alves@exemplo.org', senha: SENHA_DEMO })).toEqual({
      ok: false,
      erro: {
        codigo: 'CONTA_INATIVA',
        mensagem: 'Esta Conta foi inativada e não pode entrar. Motivo: Profissional transferido para outro município.',
      },
    })
  })
})

describe('sessão', () => {
  const SESSAO_INVALIDA = {
    ok: false,
    erro: { codigo: 'SESSAO_INVALIDA', mensagem: 'Sua sessão terminou. Entre novamente.' },
  }

  it('depois de sair, a sessão não serve mais para nenhuma operação', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, 'juliana.souza@exemplo.org')

    expect(servico.autenticacao.sair(sessao)).toEqual({ ok: true, dados: null })

    expect(servico.autenticacao.contaAtual(sessao)).toEqual(SESSAO_INVALIDA)
  })

  it('sessão desconhecida é recusada', () => {
    const servico = criarServicoDeTeste()

    expect(servico.autenticacao.contaAtual({ id: 'inventada' })).toEqual(SESSAO_INVALIDA)
  })

  it('a sessão sobrevive a recarregar a página (novo serviço sobre o mesmo armazenamento)', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const sessao = entrarComo(criarServicoDeTeste({ armazenamento }), 'carlos.gomes@exemplo.org')

    const recarregado = criarServicoDeTeste({ armazenamento })

    expect(recarregado.autenticacao.contaAtual(sessao)).toMatchObject({ ok: true, dados: { nome: 'Carlos Gomes' } })
  })

  it('Conta da Equipe é identificada pelo CAPS; o Matriciador, pelo CAPS da sua Equipe', () => {
    const servico = criarServicoDeTeste()

    const referencia = servico.autenticacao.contaAtual(entrarComo(servico, 'carlos.gomes@exemplo.org'))
    const matriciador = servico.autenticacao.contaAtual(entrarComo(servico, 'ana.lima@exemplo.org'))

    const capsGeralNorte = { id: 'caps-geral-norte', nome: 'CAPS Geral Norte', tipo: 'CAPS' }
    expect(referencia).toMatchObject({ ok: true, dados: { perfilRotulo: 'Profissional de Referência', unidade: capsGeralNorte } })
    expect(matriciador).toMatchObject({ ok: true, dados: { perfilRotulo: 'Matriciador', unidade: capsGeralNorte } })
  })

  it('Administrador do sistema e Coordenador da RAPS não têm Unidade de Saúde', () => {
    const servico = criarServicoDeTeste()

    const administrador = servico.autenticacao.contaAtual(entrarComo(servico, 'marta.ribeiro@exemplo.org'))
    const coordenador = servico.autenticacao.contaAtual(entrarComo(servico, 'paulo.mendes@exemplo.org'))

    expect(administrador).toMatchObject({ ok: true, dados: { perfil: 'ADMINISTRADOR', unidade: null } })
    expect(coordenador).toMatchObject({ ok: true, dados: { perfil: 'COORDENADOR_RAPS', unidade: null } })
  })
})
