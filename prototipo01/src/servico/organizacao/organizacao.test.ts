import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const SEM_PERMISSAO = {
  ok: false,
  erro: { codigo: 'SEM_PERMISSAO', mensagem: 'Sem permissão: esta função não está disponível para o seu Perfil.' },
}

describe('minha UBS (tela inicial do Profissional da UBS)', () => {
  it('Profissional da UBS vê a sua UBS, a sua eSF e a Região', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, 'juliana.souza@exemplo.org')

    expect(servico.organizacao.minhaUbs(sessao)).toEqual({
      ok: true,
      dados: {
        ubs: { id: 'ubs-santa-esperanca', nome: 'UBS Santa Esperança' },
        esf: { id: 'esf-ipe', nome: 'eSF Ipê' },
        regiao: { id: 'regiao-norte', nome: 'Região Norte' },
      },
    })
  })

  it.each([
    ['Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não abre a tela inicial da UBS', (_perfil, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.organizacao.minhaUbs(entrarComo(servico, email))).toEqual(SEM_PERMISSAO)
  })
})

describe('panorama da rede (tela inicial do Administrador do sistema e do Coordenador da RAPS)', () => {
  it('mostra 2 Regiões, cada uma com 2 UBS de 2 eSF e os CAPS Geral, AD e i, cada um com a sua Equipe, e um CAPS ainda sem Equipe', () => {
    const servico = criarServicoDeTeste()

    const resultado = servico.organizacao.panorama(entrarComo(servico, 'marta.ribeiro@exemplo.org'))

    expect(resultado).toEqual({
      ok: true,
      dados: {
        regioes: [
          {
            id: 'regiao-norte',
            nome: 'Região Norte',
            ubs: [
              { id: 'ubs-santa-esperanca', nome: 'UBS Santa Esperança', esf: ['eSF Ipê', 'eSF Jacarandá'] },
              { id: 'ubs-centro', nome: 'UBS Centro', esf: ['eSF Aroeira', 'eSF Buriti'] },
            ],
            caps: [
              { id: 'caps-geral-norte', nome: 'CAPS Geral Norte', tipo: 'CAPS Geral', equipe: 'Equipe de matriciamento do CAPS Geral Norte' },
              { id: 'caps-ad-norte', nome: 'CAPS AD Norte', tipo: 'CAPS AD', equipe: 'Equipe de matriciamento do CAPS AD Norte' },
              { id: 'caps-i-norte', nome: 'CAPS i Norte', tipo: 'CAPS i', equipe: 'Equipe de matriciamento do CAPS i Norte' },
              { id: 'caps-i-vila-nova', nome: 'CAPS i Vila Nova', tipo: 'CAPS i', equipe: null },
            ],
          },
          {
            id: 'regiao-sul',
            nome: 'Região Sul',
            ubs: [
              { id: 'ubs-terrenos-novos', nome: 'UBS Terrenos Novos', esf: ['eSF Cajueiro', 'eSF Mangueira'] },
              { id: 'ubs-sinha-saboia', nome: 'UBS Sinhá Saboia', esf: ['eSF Pequi', 'eSF Babaçu'] },
            ],
            caps: [
              { id: 'caps-geral-sul', nome: 'CAPS Geral Sul', tipo: 'CAPS Geral', equipe: 'Equipe de matriciamento do CAPS Geral Sul' },
              { id: 'caps-ad-sul', nome: 'CAPS AD Sul', tipo: 'CAPS AD', equipe: 'Equipe de matriciamento do CAPS AD Sul' },
              { id: 'caps-i-sul', nome: 'CAPS i Sul', tipo: 'CAPS i', equipe: 'Equipe de matriciamento do CAPS i Sul' },
            ],
          },
        ],
      },
    })
  })

  it('Coordenador da RAPS também vê o panorama', () => {
    const servico = criarServicoDeTeste()

    expect(servico.organizacao.panorama(entrarComo(servico, 'paulo.mendes@exemplo.org')).ok).toBe(true)
  })

  it.each([
    ['Profissional da UBS', 'juliana.souza@exemplo.org'],
    ['Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
  ])('%s não vê o panorama', (_perfil, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.organizacao.panorama(entrarComo(servico, email))).toEqual(SEM_PERMISSAO)
  })
})
