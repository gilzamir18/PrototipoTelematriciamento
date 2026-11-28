import { describe, expect, it } from 'vitest'
import { CATEGORIAS_PROFISSIONAIS } from '@/servico/contas/repositorio'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'
import { mascararCpfCns } from '@/servico/usuario-sus/validacao'

const MARTA = 'marta.ribeiro@exemplo.org' // Administradora do sistema
const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS
const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança (Norte)
const CARLOS = 'carlos.gomes@exemplo.org' // CAPS Geral Norte
const BEATRIZ = 'beatriz.monteiro@exemplo.org' // CAPS Geral Sul
const SERGIO = 'sergio.batista@exemplo.org' // UBS Sinhá Saboia (Sul)

function exigir<T>(resultado: { ok: true; dados: T } | { ok: false; erro: { mensagem: string } }): T {
  if (!resultado.ok) throw new Error(resultado.erro.mensagem)
  return resultado.dados
}

describe('US 144: duas Regiões completas com Unidades, eSF, Equipes e Contas de todos os Perfis', () => {
  it('há 2 Regiões ativas, cada uma com 2 UBS (2 eSF cada) e CAPS Geral, AD e i com Equipe ativa', () => {
    const servico = criarServicoDeTeste()
    const marta = entrarComo(servico, MARTA)
    const paulo = entrarComo(servico, PAULO)

    const { regioes } = exigir(servico.organizacao.panorama(marta))
    expect(regioes.map((r) => r.id)).toEqual(['regiao-norte', 'regiao-sul'])

    const consulta = exigir(servico.consulta.casos(paulo))

    for (const regiao of regioes) {
      expect(regiao.ubs).toHaveLength(2)
      for (const ubs of regiao.ubs) {
        expect(ubs.esf).toHaveLength(2)
      }

      const tiposDeCaps = new Set(regiao.caps.map((c) => c.tipo))
      expect(tiposDeCaps).toEqual(new Set(['CAPS Geral', 'CAPS AD', 'CAPS i']))

      const sufixo = regiao.id.replace('regiao-', '')
      const equipesDaRegiao = consulta.opcoes.equipes.filter((e) => e.regiaoId === regiao.id)
      expect(equipesDaRegiao.map((e) => e.id).sort()).toEqual([
        `equipe-caps-ad-${sufixo}`,
        `equipe-caps-geral-${sufixo}`,
        `equipe-caps-i-${sufixo}`,
      ])
    }
  })

  it('há Contas ativas de todos os Perfis com categoria profissional nas duas Regiões', () => {
    const servico = criarServicoDeTeste()
    const { contas } = exigir(servico.autenticacao.contasDeDemonstracao())
    const ativas = contas.filter((c) => c.ativa)

    expect(new Set(ativas.map((c) => c.perfil))).toEqual(
      new Set(['ADMINISTRADOR', 'COORDENADOR_RAPS', 'PROFISSIONAL_UBS', 'PROFISSIONAL_REFERENCIA', 'MATRICIADOR']),
    )

    for (const conta of contas) {
      expect(CATEGORIAS_PROFISSIONAIS).toContain(conta.categoriaProfissional)
    }

    // Cada uma das 2 Regiões tem Profissionais de UBS (4), Profissionais de Referência (>=3) e Matriciadores (6) ativos.
    const ubsNorte = new Set(['UBS Santa Esperança', 'UBS Centro'])
    const ubsSul = new Set(['UBS Terrenos Novos', 'UBS Sinhá Saboia'])
    const capsNorte = new Set(['CAPS Geral Norte', 'CAPS AD Norte', 'CAPS i Norte', 'CAPS i Vila Nova'])
    const capsSul = new Set(['CAPS Geral Sul', 'CAPS AD Sul', 'CAPS i Sul'])

    expect(ativas.filter((c) => c.perfil === 'PROFISSIONAL_UBS' && ubsNorte.has(c.unidade ?? ''))).toHaveLength(4)
    expect(ativas.filter((c) => c.perfil === 'PROFISSIONAL_UBS' && ubsSul.has(c.unidade ?? ''))).toHaveLength(4)
    expect(ativas.filter((c) => c.perfil === 'PROFISSIONAL_REFERENCIA' && capsNorte.has(c.unidade ?? ''))).toHaveLength(4)
    expect(ativas.filter((c) => c.perfil === 'PROFISSIONAL_REFERENCIA' && capsSul.has(c.unidade ?? ''))).toHaveLength(3)
    expect(ativas.filter((c) => c.perfil === 'MATRICIADOR' && capsNorte.has(c.unidade ?? ''))).toHaveLength(6)
    expect(ativas.filter((c) => c.perfil === 'MATRICIADOR' && capsSul.has(c.unidade ?? ''))).toHaveLength(6)
  })
})

describe('US 145 e Ticket #27: cobertura completa dos estados do Caso, da Reunião e dos cenários', () => {
  it('cobre todos os estados do Caso (inclusive Concluído e Devolvido)', () => {
    const servico = criarServicoDeTeste()
    const paulo = entrarComo(servico, PAULO)
    const { casos } = exigir(servico.consulta.casos(paulo))

    const estados = new Set(casos.map((c) => c.estado))
    expect(estados).toEqual(
      new Set([
        'RASCUNHO',
        'ENVIADO',
        'EM_ANALISE',
        'AGUARDANDO_INFORMACOES',
        'REUNIAO_AGENDADA',
        'EM_ACOMPANHAMENTO',
        'CONCLUIDO',
      ]),
    )

    const concluidos = casos.filter((c) => c.estado === 'CONCLUIDO')
    const motivos = new Set(concluidos.map((c) => c.motivoDaConclusao))
    expect(motivos).toEqual(new Set(['CONCLUIDO', 'DEVOLVIDO']))
  })

  it('cobre todos os estados da Reunião (AGENDADA, EM_ANDAMENTO, REALIZADA e CANCELADA)', () => {
    const servico = criarServicoDeTeste()
    const paulo = entrarComo(servico, PAULO)
    const { reunioes } = exigir(servico.consulta.reunioes(paulo))

    expect(new Set(reunioes.map((r) => r.estado))).toEqual(
      new Set(['AGENDADA', 'EM_ANDAMENTO', 'REALIZADA', 'CANCELADA']),
    )
    expect(new Set(reunioes.map((r) => r.regiao))).toEqual(new Set(['Região Norte', 'Região Sul']))
  })

  it('traz todos os cenários exigidos pela US 145 prontos para demonstração', () => {
    const servico = criarServicoDeTeste()
    const paulo = entrarComo(servico, PAULO)
    const carlos = entrarComo(servico, CARLOS)
    const juliana = entrarComo(servico, JULIANA)

    // 1. Um Caso aguardando informações com pergunta aberta.
    const aguardando = exigir(servico.consulta.abrirCaso(paulo, 'caso-aguardando-francisca'))
    expect(aguardando.estado).toBe('AGUARDANDO_INFORMACOES')
    expect(aguardando.pedidosDeInformacoes).toHaveLength(1)
    expect(aguardando.pedidosDeInformacoes[0].resposta).toBeNull()

    // 2. Um Caso devolvido com orientações.
    const devolvido = exigir(servico.consulta.abrirCaso(paulo, 'caso-devolvido-maria'))
    expect(devolvido.estado).toBe('CONCLUIDO')
    expect(devolvido.motivoDaConclusao).toBe('DEVOLVIDO')
    expect(devolvido.devolucao?.orientacoes.length).toBeGreaterThan(20)

    // 3. Reunião remota agendada para hoje às 14h, com 3 Casos de 2 UBS às 14:25, 15:25 e 16:25.
    const remotaHoje = exigir(servico.consulta.abrirReuniao(paulo, 'reuniao-remota-beatriz'))
    expect(remotaHoje).toMatchObject({
      modalidade: 'REMOTO',
      estado: 'AGENDADA',
      data: '2026-04-16',
      inicio: '14:00',
    })
    expect(remotaHoje.casos).toHaveLength(3)
    expect(remotaHoje.casos.map((c) => c.horario)).toEqual(['14:25', '15:25', '16:25'])
    expect(new Set(remotaHoje.casos.map((c) => c.ubs)).size).toBe(2)

    // 4. Reunião presencial agendada.
    const presencialAgendada = exigir(servico.consulta.abrirReuniao(paulo, 'reuniao-presencial-antonio'))
    expect(presencialAgendada).toMatchObject({ modalidade: 'PRESENCIAL', estado: 'AGENDADA' })
    expect(presencialAgendada.local).toBeTruthy()

    // 5. Reunião realizada com Ata, um Caso com PTS e um Caso não discutido que voltou à Análise.
    const realizada = exigir(servico.consulta.abrirReuniao(paulo, 'reuniao-realizada-claudia'))
    expect(realizada.estado).toBe('REALIZADA')
    const ata = exigir(servico.reuniao.ataDaReuniao(carlos, 'reuniao-realizada-claudia'))
    expect(ata).toMatchObject({
      estadoDaReuniao: 'REALIZADA',
      editavel: false,
      casosDiscutidos: [expect.objectContaining({ casoId: 'caso-discutido-claudia' })],
      casosNaoDiscutidos: [expect.objectContaining({ casoId: 'caso-nao-discutido-edson' })],
    })
    const pts = exigir(servico.pts.ptsDoCaso(juliana, 'caso-discutido-claudia'))
    expect(pts).toMatchObject({ existe: true, situacao: 'DEFINITIVO' })
    const naoDiscutido = exigir(servico.consulta.abrirCaso(paulo, 'caso-nao-discutido-edson'))
    expect(naoDiscutido.estado).toBe('EM_ANALISE')

    // 6. Um Caso derivado de outro.
    const vinculos = exigir(servico.caso.vinculosDoCaso(juliana, 'caso-derivado-claudia'))
    expect(vinculos.casoDeOrigem).toMatchObject({ casoId: 'caso-discutido-claudia' })
    const vinculosDaOrigem = exigir(servico.caso.vinculosDoCaso(juliana, 'caso-discutido-claudia'))
    expect(vinculosDaOrigem.casosDerivados).toContainEqual(
      expect.objectContaining({ casoId: 'caso-derivado-claudia' }),
    )
  })

  it('há uma Reunião EM_ANDAMENTO na Região Sul com Caso em discussão, sala acessível e rascunhos de Registro e Ata', () => {
    const servico = criarServicoDeTeste()
    const beatriz = entrarComo(servico, BEATRIZ)
    const sergio = entrarComo(servico, SERGIO)

    const andamento = exigir(servico.reuniao.andamentoDaReuniao(beatriz, 'reuniao-em-andamento-sonia'))
    expect(andamento).toMatchObject({
      casoEmDiscussao: 'caso-em-andamento-sonia',
      reuniao: {
        estado: 'EM_ANDAMENTO',
        modalidade: 'REMOTO',
        data: '2026-04-16',
        equipe: { nome: 'CAPS Geral Sul' },
        casos: [{ casoId: 'caso-em-andamento-sonia', protocolo: 'MAT-2026-0131', situacao: 'EM_DISCUSSAO' }],
      },
    })

    const salaEquipe = exigir(servico.reuniao.salaDaReuniao(beatriz, 'reuniao-em-andamento-sonia'))
    expect(salaEquipe).toMatchObject({ acesso: 'NA_SALA', papel: 'EQUIPE' })

    const salaUbs = exigir(servico.reuniao.salaDaReuniao(sergio, 'reuniao-em-andamento-sonia'))
    expect(salaUbs).toMatchObject({
      acesso: 'NA_SALA',
      papel: 'UBS',
      casoEmDiscussao: { casoId: 'caso-em-andamento-sonia' },
    })

    const registro = exigir(servico.registro.registroDoCaso(sergio, 'caso-em-andamento-sonia'))
    expect(registro).toMatchObject({ editavel: true })
    expect(registro?.situacaoDasSecoes.find((s) => s.secao === 'discussao')?.concluida).toBe(true)

    const ata = exigir(servico.reuniao.ataDaReuniao(beatriz, 'reuniao-em-andamento-sonia'))
    expect(ata).toMatchObject({ editavel: true, estadoDaReuniao: 'EM_ANDAMENTO' })
  })
})

describe('US 146: dados fictícios, e-mails @exemplo.org e nenhum CPF/CNS completo', () => {
  it('todas as Contas (ativas e inativas) têm e-mails únicos @exemplo.org', () => {
    const servico = criarServicoDeTeste()
    const { contas } = exigir(servico.autenticacao.contasDeDemonstracao())

    for (const conta of contas) {
      expect(conta.email).toMatch(/^[a-z0-9.]+@exemplo\.org$/)
    }
    expect(new Set(contas.map((c) => c.email)).size).toBe(contas.length)
  })

  it('nenhum Usuário do SUS tem CPF/CNS completo e todos os identificadores US-XXXXXX são únicos', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)
    const encontrados = []
    for (let numero = 80; numero <= 120; numero++) {
      const id = `US-${String(numero).padStart(6, '0')}`
      const resultado = exigir(servico.usuarioSus.buscar(juliana, id))
      expect(resultado.length).toBeLessThanOrEqual(1)
      encontrados.push(...resultado)
    }

    expect(encontrados.length).toBeGreaterThanOrEqual(21)
    expect(new Set(encontrados.map((u) => u.identificador)).size).toBe(encontrados.length)
    for (const usuario of encontrados) {
      expect(usuario.identificador).toMatch(/^US-\d{6}$/)
      if (usuario.cpfCns !== null) {
        expect(mascararCpfCns(usuario.cpfCns)).toBe(usuario.cpfCns)
        expect(usuario.cpfCns).toContain('X')
      }
    }
  })

  it('protocolos dos Casos são únicos e nenhum Caso enviado está com solicitação incompleta', () => {
    const servico = criarServicoDeTeste()
    const paulo = entrarComo(servico, PAULO)
    const { casos } = exigir(servico.consulta.casos(paulo))

    const protocolos = casos.map((c) => c.protocolo).filter((p): p is string => p !== null)
    expect(new Set(protocolos).size).toBe(protocolos.length)

    for (const item of casos) {
      if (item.estado === 'RASCUNHO') {
        expect(item.protocolo).toBeNull()
      } else {
        expect(item.protocolo).toMatch(/^MAT-\d{4}-\d{4}$/)
        const detalhe = exigir(servico.consulta.abrirCaso(paulo, item.casoId))
        expect(detalhe.solicitacao.identificacao.equipeId).toBeTruthy()
        expect(detalhe.solicitacao.participacao.confirmacao).toBe(true)
      }
    }
  })
})

describe('Datas relativas ao relógio do serviço em diferentes datas, horários e anos', () => {
  it.each([
    ['padrão (2026-04-16 10h)', '2026-04-16T10:00:00-03:00', '2026-04-16'],
    ['início do dia em Brasília (00:05)', '2026-04-16T00:05:00-03:00', '2026-04-16'],
    ['fim do dia em Brasília (22:30)', '2026-04-16T22:30:00-03:00', '2026-04-16'],
    ['virada de ano (2027-01-01 10h)', '2027-01-01T10:00:00-03:00', '2027-01-01'],
    ['outro ano (2027-08-20 15h)', '2027-08-20T15:00:00-03:00', '2027-08-20'],
  ])('carrega e restaura sem violar regras em %s', (_rotulo, iso, dataEsperada) => {
    const servico = criarServicoDeTeste({ agora: new Date(iso) })
    expect(servico.sistema.restaurarDadosDeDemonstracao()).toEqual({ ok: true, dados: null })

    const paulo = entrarComo(servico, PAULO)
    const remota = exigir(servico.consulta.abrirReuniao(paulo, 'reuniao-remota-beatriz'))
    expect(remota.data).toBe(dataEsperada)
    expect(remota.inicio).toBe('14:00')

    const emAndamento = exigir(servico.consulta.abrirReuniao(paulo, 'reuniao-em-andamento-sonia'))
    expect(emAndamento.data).toBe(dataEsperada)
    expect(emAndamento.estado).toBe('EM_ANDAMENTO')

    const beatriz = entrarComo(servico, BEATRIZ)
    const sala = exigir(servico.reuniao.salaDaReuniao(beatriz, 'reuniao-em-andamento-sonia'))
    expect(sala.acesso).toBe('NA_SALA')
    if (sala.acesso === 'NA_SALA') {
      expect(new Date(sala.inicioDoCronometro).getTime()).toBeLessThanOrEqual(new Date(sala.agora).getTime())
    }
  })
})
