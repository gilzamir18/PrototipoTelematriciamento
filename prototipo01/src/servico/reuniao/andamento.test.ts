import { describe, expect, it } from 'vitest'
import type { Servico } from '@/servico'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

/**
 * Dados de demonstração: Reunião presencial do CAPS Geral Norte, hoje (16/04/2026) às 14h, AGENDADA,
 * com Carlos Gomes (Profissional de Referência) e Ana Lima (composição), e dois Casos da UBS Santa
 * Esperança: Mateus às 14h (eSF Ipê) e Lúcia às 15h (eSF Jacarandá).
 */
const REUNIAO = 'reuniao-presencial-mateus'
const MATEUS = 'caso-reuniao-mateus'
const LUCIA = 'caso-reuniao-lucia'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora da composição
const TIAGO = 'tiago.rocha@exemplo.org' // Matriciador do CAPS Geral Norte, fora da composição
const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê (Caso do Mateus)

function andamento(servico: Servico, email = CARLOS) {
  const resultado = servico.reuniao.andamentoDaReuniao(entrarComo(servico, email), REUNIAO)
  if (!resultado.ok) throw new Error(resultado.erro.mensagem)
  return resultado.dados
}

function iniciar(servico: Servico, email = CARLOS) {
  return servico.reuniao.iniciar(entrarComo(servico, email), REUNIAO)
}

function abrir(servico: Servico, casoId: string, email = CARLOS) {
  return servico.reuniao.abrirDiscussao(entrarComo(servico, email), { reuniaoId: REUNIAO, casoId })
}

describe('pauta da Reunião (US 105)', () => {
  it('a Equipe da Reunião vê cada Caso com o horário previsto e a situação', () => {
    const servico = criarServicoDeTeste()

    const dados = andamento(servico, ANA)

    expect(dados.reuniao).toMatchObject({ estado: 'AGENDADA', rotuloDoEstado: 'Agendada', inicioReal: null, modalidade: 'PRESENCIAL' })
    expect(dados.reuniao.casos.map((caso) => [caso.casoId, caso.horario, caso.fim, caso.rotuloDaSituacao])).toEqual([
      [MATEUS, '14:00', '15:00', 'Aguardando'],
      [LUCIA, '15:00', '15:45', 'Aguardando'],
    ])
    expect(dados.iniciar).toEqual({ disponivel: true })
  })

  it.each([
    ['o Matriciador fora da composição', TIAGO],
    ['a Profissional da UBS do Caso', JULIANA],
    ['a Profissional de Referência de outra Equipe', 'helena.vasconcelos@exemplo.org'],
    ['o Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
  ])('%s não abre a pauta', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.andamentoDaReuniao(entrarComo(servico, email), REUNIAO)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('Reunião inexistente', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.andamentoDaReuniao(entrarComo(servico, CARLOS), 'reuniao-que-nao-existe')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('iniciar a Reunião (US 104)', () => {
  it.each([
    ['o Profissional de Referência', CARLOS],
    ['a Matriciadora da composição', ANA],
  ])('%s inicia no dia agendado, e o sistema registra o início real', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(iniciar(servico, email)).toMatchObject({ ok: true })

    expect(andamento(servico).reuniao).toMatchObject({
      estado: 'EM_ANDAMENTO',
      rotuloDoEstado: 'Em andamento',
      inicioReal: '2026-04-16T13:00:00.000Z',
    })
  })

  it.each([
    ['o Matriciador fora da composição', TIAGO],
    ['a Profissional da UBS do Caso', JULIANA],
    ['a Profissional de Referência de outra Equipe', 'helena.vasconcelos@exemplo.org'],
  ])('%s não inicia, e a Reunião continua agendada', (_quem, email) => {
    const servico = criarServicoDeTeste()

    expect(iniciar(servico, email)).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
    expect(andamento(servico).reuniao.estado).toBe('AGENDADA')
  })

  it('antes do dia agendado não inicia; a partir do dia, sim', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico = criarServicoDeTeste({ armazenamento })
    const agendada = servico.reuniao.agendarNovaReuniao(entrarComo(servico, CARLOS), {
      casoId: 'caso-em-analise-jose',
      modalidade: 'REMOTO',
      local: '',
      data: '2026-04-20',
      inicio: '14:00',
      composicao: ['conta-ana-lima'],
      caso: {
        horario: '14:00',
        duracaoEmMinutos: 60,
        participantes: { equipeDaUbs: true, usuario: false, familia: false, outros: null },
        objetivos: 'Definir a conduta.',
      },
    })
    if (!agendada.ok) throw new Error(agendada.erro.mensagem)
    const { reuniaoId } = agendada.dados

    expect(servico.reuniao.iniciar(entrarComo(servico, CARLOS), reuniaoId)).toMatchObject({
      ok: false,
      erro: { codigo: 'ANTES_DO_DIA_AGENDADO' },
    })
    expect(servico.reuniao.andamentoDaReuniao(entrarComo(servico, CARLOS), reuniaoId)).toMatchObject({
      ok: true,
      dados: { reuniao: { estado: 'AGENDADA' }, iniciar: { disponivel: false, motivo: expect.stringContaining('20/04/2026') } },
    })

    const noDia = criarServicoDeTeste({ armazenamento, agora: new Date('2026-04-20T07:00:00-03:00') })
    expect(noDia.reuniao.iniciar(entrarComo(noDia, CARLOS), reuniaoId)).toMatchObject({ ok: true })
  })

  it('uma Reunião já iniciada não é iniciada de novo', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)

    expect(iniciar(servico, ANA)).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' } })
    expect(andamento(servico).iniciar).toMatchObject({ disponivel: false })
  })
})

describe('abrir a discussão de um Caso (US 106)', () => {
  it('em qualquer ordem: o Caso passa a "Em discussão", com o início real registrado', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)

    expect(abrir(servico, LUCIA, ANA)).toMatchObject({ ok: true })

    const dados = andamento(servico)
    expect(dados.reuniao.casos.find((caso) => caso.casoId === LUCIA)).toMatchObject({
      situacao: 'EM_DISCUSSAO',
      rotuloDaSituacao: 'Em discussão',
      inicioReal: '2026-04-16T13:00:00.000Z',
      fimReal: null,
    })
    expect(dados.casoEmDiscussao).toBe(LUCIA)
  })

  it('antes de iniciar a Reunião, nenhum Caso é aberto', () => {
    const servico = criarServicoDeTeste()

    expect(abrir(servico, MATEUS)).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' } })
    expect(andamento(servico).acoesDosCasos[MATEUS].abrir).toMatchObject({ disponivel: false })
  })

  it('um Caso em discussão por vez', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)
    abrir(servico, MATEUS)

    expect(abrir(servico, LUCIA)).toMatchObject({ ok: false, erro: { codigo: 'OUTRO_CASO_EM_DISCUSSAO' } })
    const dados = andamento(servico)
    expect(dados.reuniao.casos.find((caso) => caso.casoId === LUCIA)?.situacao).toBe('AGUARDANDO')
    expect(dados.acoesDosCasos[LUCIA].abrir).toEqual({
      disponivel: false,
      motivo: expect.stringContaining('Encerre o Caso em discussão'),
    })
  })

  it('o Caso já em discussão não é aberto de novo', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)
    abrir(servico, MATEUS)

    expect(abrir(servico, MATEUS)).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' } })
  })

  it.each([
    ['o Matriciador fora da composição', TIAGO],
    ['a Profissional da UBS do Caso', JULIANA],
  ])('%s não abre a discussão', (_quem, email) => {
    const servico = criarServicoDeTeste()
    iniciar(servico)

    expect(abrir(servico, MATEUS, email)).toMatchObject({ ok: false, erro: { codigo: 'SEM_PERMISSAO' } })
  })

  it('um Caso que não está na Reunião', () => {
    const servico = criarServicoDeTeste()
    iniciar(servico)

    expect(abrir(servico, 'caso-em-analise-jose')).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA_DA_REUNIAO' } })
  })
})
