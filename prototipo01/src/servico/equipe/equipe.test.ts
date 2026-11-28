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
