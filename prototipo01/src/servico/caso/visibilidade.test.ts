import { describe, expect, it } from 'vitest'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import type { EquipeDeMatriciamento } from '@/servico/equipe/repositorio'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const HELENA = 'helena.vasconcelos@exemplo.org' // Profissional de Referência do CAPS AD Norte
const CASO_DA_EQUIPE_ATIVA = 'caso-em-analise-maria' // enviado à Equipe ativa do CAPS Geral Norte

describe('visibilidade do Caso com uma Equipe inativada no mesmo CAPS (RN13, ADR 0006)', () => {
  it('o Profissional de Referência continua vendo os Casos da Equipe ativa e os da inativada', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico = criarServicoDeTeste({ armazenamento })
    // Uma Equipe antiga do mesmo CAPS, inativada, gravada antes da ativa.
    const antiga = {
      id: 'equipe-antiga-caps-geral-norte',
      nome: 'Equipe de matriciamento antiga do CAPS Geral Norte',
      capsId: 'caps-geral-norte',
      ativa: false,
    } satisfies EquipeDeMatriciamento
    const equipes = armazenamento.ler<EquipeDeMatriciamento[]>('colecao:equipes-matriciamento') ?? []
    armazenamento.gravar('colecao:equipes-matriciamento', [antiga, ...equipes])

    expect(servico.caso.vinculosDoCaso(entrarComo(servico, CARLOS), CASO_DA_EQUIPE_ATIVA)).toMatchObject({ ok: true })
    expect(servico.caso.vinculosDoCaso(entrarComo(servico, HELENA), CASO_DA_EQUIPE_ATIVA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})
