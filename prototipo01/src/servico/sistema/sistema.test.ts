import { describe, expect, it } from 'vitest'
import { criarServico } from '@/servico'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'

const HOJE = new Date('2026-04-16T10:00:00-03:00')

function servicoDeTeste() {
  let proximo = 1
  return criarServico({
    armazenamento: criarArmazenamentoEmMemoria(),
    relogio: () => HOJE,
    gerarId: () => `id-${proximo++}`,
  })
}

describe('sistema', () => {
  it('identifica o protótipo e marca a data pelo relógio injetado', () => {
    const resultado = servicoDeTeste().sistema.identificar()

    expect(resultado).toEqual({
      ok: true,
      dados: {
        nome: 'Telematriciamento',
        slogan: 'Apoio compartilhado para o cuidado',
        aviso: 'Protótipo — todos os dados são fictícios',
        agora: '2026-04-16T13:00:00.000Z',
      },
    })
  })
})
