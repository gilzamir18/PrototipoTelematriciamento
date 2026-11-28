import { describe, expect, it } from 'vitest'
import { CATEGORIAS_PROFISSIONAIS } from '@/servico/contas/repositorio'
import { criarServicoDeTeste, entrarComo, SENHA_DEMO } from '@/servico/nucleo/servico-de-teste'

describe('Contas de demonstração', () => {
  it('o painel destaca uma Conta de cada Perfil e a Conta inativada', () => {
    const { contas } = painel()

    expect(contas.filter((conta) => conta.destaque).map((c) => [c.perfilRotulo, c.nome, c.unidade, c.ativa])).toEqual([
      ['Profissional da UBS', 'Juliana Souza', 'UBS Santa Esperança', true],
      ['Profissional de Referência', 'Carlos Gomes', 'CAPS Geral Norte', true],
      ['Matriciador', 'Ana Lima', 'CAPS Geral Norte', true],
      ['Coordenador da RAPS', 'Paulo Mendes', null, true],
      ['Administrador do sistema', 'Marta Ribeiro', null, true],
      ['Profissional da UBS', 'Roberto Alves', 'UBS Centro', false],
    ])
  })

  it('há Contas de todos os Perfis, com categoria profissional da lista e e-mails únicos @exemplo.org', () => {
    const { contas } = painel()

    expect(new Set(contas.map((conta) => conta.perfil))).toEqual(
      new Set(['ADMINISTRADOR', 'COORDENADOR_RAPS', 'PROFISSIONAL_UBS', 'PROFISSIONAL_REFERENCIA', 'MATRICIADOR']),
    )
    for (const conta of contas) {
      expect(conta.email).toMatch(/^[a-z]+\.[a-z]+@exemplo\.org$/)
      expect(CATEGORIAS_PROFISSIONAIS).toContain(conta.categoriaProfissional)
    }
    expect(new Set(contas.map((conta) => conta.email)).size).toBe(contas.length)
  })

  it('cada eSF tem um Profissional da UBS, cada CAPS, um Profissional de Referência, e cada Equipe, dois Matriciadores', () => {
    const { contas } = painel()
    const ativas = contas.filter((conta) => conta.ativa)

    expect(ativas.filter((conta) => conta.perfil === 'PROFISSIONAL_UBS')).toHaveLength(8)
    expect(ativas.filter((conta) => conta.perfil === 'PROFISSIONAL_REFERENCIA')).toHaveLength(7)
    expect(ativas.filter((conta) => conta.perfil === 'MATRICIADOR')).toHaveLength(12)
  })

  it('toda Conta ativa do painel entra com a senha de demonstração', () => {
    const servico = criarServicoDeTeste()
    const dados = painel(servico)

    expect(dados.senha).toBe(SENHA_DEMO)
    for (const conta of dados.contas.filter((c) => c.ativa)) {
      expect(servico.autenticacao.entrar({ email: conta.email, senha: dados.senha }).ok).toBe(true)
    }
  })
})

describe('restaurar os dados de demonstração', () => {
  it('apaga as sessões abertas, para todo mundo recomeçar do mesmo ponto', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, 'juliana.souza@exemplo.org')

    expect(servico.sistema.restaurarDadosDeDemonstracao()).toEqual({ ok: true, dados: null })

    expect(servico.autenticacao.contaAtual(sessao)).toMatchObject({ ok: false, erro: { codigo: 'SESSAO_INVALIDA' } })
  })

  it('depois de restaurar, as Contas de demonstração continuam entrando', () => {
    const servico = criarServicoDeTeste()

    servico.sistema.restaurarDadosDeDemonstracao()

    expect(servico.autenticacao.entrar({ email: 'carlos.gomes@exemplo.org', senha: SENHA_DEMO }).ok).toBe(true)
  })
})

function painel(servico = criarServicoDeTeste()) {
  const resultado = servico.autenticacao.contasDeDemonstracao()
  if (!resultado.ok) throw new Error(resultado.erro.mensagem)
  return resultado.dados
}
