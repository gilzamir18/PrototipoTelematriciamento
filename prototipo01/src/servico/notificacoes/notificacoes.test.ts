import { describe, expect, it } from 'vitest'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const JULIANA = 'juliana.souza@exemplo.org' // Profissional da UBS Santa Esperança (eSF Ipê)
const RENATO = 'renato.farias@exemplo.org' // Profissional da UBS Santa Esperança (eSF Jacarandá)
const LUANA = 'luana.prado@exemplo.org' // Profissional da UBS Centro (eSF Aroeira)
const FABIO = 'fabio.nogueira@exemplo.org' // Profissional da UBS Centro (eSF Buriti)
const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora do CAPS Geral Norte
const TIAGO = 'tiago.rocha@exemplo.org' // Matriciador do CAPS Geral Norte
const HELENA = 'helena.vasconcelos@exemplo.org' // Profissional de Referência do CAPS AD Norte
const FERNANDA = 'fernanda.dias@exemplo.org' // Matriciadora do CAPS AD Norte
const GUSTAVO = 'gustavo.pires@exemplo.org' // Matriciador do CAPS AD Norte
const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS
const MARTA = 'marta.ribeiro@exemplo.org' // Administradora do sistema

describe('notificações: listagem e autenticação (US 138, 142)', () => {
  it('recusa sessão encerrada em listar, marcarComoLida e marcarTodasComoLidas', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    servico.autenticacao.sair(sessao)

    expect(servico.notificacoes.listar(sessao)).toMatchObject({ ok: false, erro: { codigo: 'SESSAO_INVALIDA' } })
    expect(servico.notificacoes.marcarComoLida(sessao, 'qualquer-id')).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
    expect(servico.notificacoes.marcarTodasComoLidas(sessao)).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })

  it('devolve lista vazia sem erro para Administrador e Coordenador da RAPS', () => {
    const servico = criarServicoDeTeste()

    expect(servico.notificacoes.listar(entrarComo(servico, MARTA))).toEqual({
      ok: true,
      dados: { naoLidas: 0, itens: [] },
    })
    expect(servico.notificacoes.listar(entrarComo(servico, PAULO))).toEqual({
      ok: true,
      dados: { naoLidas: 0, itens: [] },
    })
  })

  it('recusa NAO_ENCONTRADO ao marcar notificação inexistente como lida', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    expect(servico.notificacoes.marcarComoLida(sessao, 'notificacao-que-nao-existe')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })

  it('cada Conta só vê e marca as próprias notificações; marcar de outra Conta falha com SEM_PERMISSAO', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)
    const ana = entrarComo(servico, ANA)
    const juliana = entrarComo(servico, JULIANA)
    const renato = entrarComo(servico, RENATO)

    // Cria uma notificação real para a UBS Santa Esperança via pedido de informações
    const pedido = servico.analise.solicitarInformacoes(carlos, {
      casoId: 'caso-em-analise-maria',
      pergunta: 'A usuária conseguiu retomar o trabalho?',
    })
    expect(pedido.ok).toBe(true)

    const listaJuliana = servico.notificacoes.listar(juliana)
    const listaRenato = servico.notificacoes.listar(renato)
    expect(listaJuliana.ok).toBe(true)
    expect(listaRenato.ok).toBe(true)
    if (!listaJuliana.ok || !listaRenato.ok) return

    const daJuliana = listaJuliana.dados.itens[0]
    expect(daJuliana).toBeDefined()
    expect(daJuliana.lida).toBe(false)

    // Renato, Ana e Coordenador não podem marcar a notificação da Juliana como lida
    expect(servico.notificacoes.marcarComoLida(renato, daJuliana.id)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.notificacoes.marcarComoLida(ana, daJuliana.id)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.notificacoes.marcarComoLida(entrarComo(servico, PAULO), daJuliana.id)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })

    // Juliana marca a sua como lida (e repetir é idempotente)
    const marcada = servico.notificacoes.marcarComoLida(juliana, daJuliana.id)
    expect(marcada).toMatchObject({
      ok: true,
      dados: { id: daJuliana.id, lida: true, lidaEm: expect.any(String) },
    })
    const repetida = servico.notificacoes.marcarComoLida(juliana, daJuliana.id)
    expect(repetida).toEqual(marcada)

    // A notificação equivalente do Renato continua não lida
    const listaRenatoDepois = servico.notificacoes.listar(renato)
    expect(listaRenatoDepois.ok).toBe(true)
    if (!listaRenatoDepois.ok) return
    expect(listaRenatoDepois.dados.itens[0].lida).toBe(false)
  })

  it('ordena da mais recente à mais antiga e marca todas da própria Conta como lidas', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico1 = criarServicoDeTeste({
      armazenamento,
      agora: new Date('2026-04-16T10:00:00-03:00'),
    })
    const carlos = entrarComo(servico1, CARLOS)
    const juliana = entrarComo(servico1, JULIANA)
    const renato = entrarComo(servico1, RENATO)

    const primeira = servico1.analise.solicitarInformacoes(carlos, {
      casoId: 'caso-em-analise-maria',
      pergunta: 'Qual foi a adesão às orientações?',
    })
    expect(primeira.ok).toBe(true)

    const servico2 = criarServicoDeTeste({
      armazenamento,
      agora: new Date('2026-04-16T10:15:00-03:00'),
    })
    const segunda = servico2.analise.concluir(carlos, 'caso-discutido-claudia')
    expect(segunda.ok).toBe(true)

    const antes = servico2.notificacoes.listar(juliana)
    expect(antes.ok).toBe(true)
    if (!antes.ok) return
    expect(antes.dados.itens.slice(0, 2).map((n) => n.tipo)).toEqual(['CASO_CONCLUIDO', 'PEDIDO_DE_INFORMACOES'])
    const totalNaoLidasAntes = antes.dados.naoLidas
    expect(totalNaoLidasAntes).toBeGreaterThanOrEqual(2)

    const marcacao = servico2.notificacoes.marcarTodasComoLidas(juliana)
    expect(marcacao).toEqual({ ok: true, dados: { marcadas: totalNaoLidasAntes } })

    const depois = servico2.notificacoes.listar(juliana)
    expect(depois.ok).toBe(true)
    if (!depois.ok) return
    expect(depois.dados.naoLidas).toBe(0)
    expect(depois.dados.itens.every((n) => n.lida && n.lidaEm !== null)).toBe(true)

    // Não afeta as notificações do colega da mesma UBS
    const doRenato = servico2.notificacoes.listar(renato)
    expect(doRenato.ok).toBe(true)
    if (!doRenato.ok) return
    expect(doRenato.dados.naoLidas).toBe(totalNaoLidasAntes)
  })
})

describe('notificações para a Equipe (US 139)', () => {
  it('Envio recebido notifica o Profissional de Referência e os Matriciadores ativos da Equipe escolhida', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)

    // Completa etapa 6 do rascunho da Maria (UBS Santa Esperança) e envia para CAPS Geral Norte
    expect(
      servico.caso.salvarEtapa(juliana, {
        casoId: 'caso-rascunho-maria',
        etapa: 'participacao',
        dados: { confirmacao: true },
      }).ok,
    ).toBe(true)
    const envio = servico.caso.enviarSolicitacao(juliana, {
      casoId: 'caso-rascunho-maria',
      equipeId: 'equipe-caps-geral-norte',
    })
    expect(envio.ok).toBe(true)
    if (!envio.ok) return

    for (const email of [CARLOS, ANA, TIAGO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'ENVIO_RECEBIDO',
        destino: '/equipe/casos/caso-rascunho-maria',
        lida: false,
      })
      expect(lista.dados.itens[0].texto).toContain(envio.dados.protocolo)
      expect(lista.dados.itens[0].texto).toContain('UBS Santa Esperança')
    }

    // Outra Equipe e a própria UBS não recebem notificação de Envio recebido
    for (const email of [HELENA, FERNANDA, JULIANA, RENATO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens.some((n) => n.tipo === 'ENVIO_RECEBIDO' && n.destino === '/equipe/casos/caso-rascunho-maria')).toBe(false)
    }
  })

  it('resposta da UBS a pedido de informações notifica a Equipe ativa do Caso', () => {
    const servico = criarServicoDeTeste()
    const juliana = entrarComo(servico, JULIANA)

    const resposta = servico.caso.responderInformacoes(juliana, {
      casoId: 'caso-aguardando-francisca',
      resposta: 'A filha informou que a mãe faz uso regular da medicação pela manhã.',
    })
    expect(resposta.ok).toBe(true)

    for (const email of [CARLOS, ANA, TIAGO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'RESPOSTA_INFORMACOES',
        destino: '/equipe/casos/caso-aguardando-francisca',
        lida: false,
      })
      expect(lista.dados.itens[0].texto).toContain('MAT-2026-0154')
    }

    // Outra Equipe não recebe
    const daHelena = servico.notificacoes.listar(entrarComo(servico, HELENA))
    expect(daHelena.ok).toBe(true)
    if (!daHelena.ok) return
    expect(daHelena.dados.itens.some((n) => n.destino === '/equipe/casos/caso-aguardando-francisca')).toBe(false)
  })
})

describe('notificações para Profissionais da UBS na Análise e Conclusão (US 140)', () => {
  it('pedido de informações notifica apenas Profissionais ativos da UBS do Caso', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    const pedido = servico.analise.solicitarInformacoes(carlos, {
      casoId: 'caso-em-analise-fatima', // UBS Centro
      pergunta: 'Há acompanhamento do CRAS no território?',
    })
    expect(pedido.ok).toBe(true)

    for (const email of [LUANA, FABIO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'PEDIDO_DE_INFORMACOES',
        destino: '/solicitacoes/caso-em-analise-fatima/caso',
        lida: false,
      })
      expect(lista.dados.itens[0].texto).toContain('CAPS Geral Norte')
      expect(lista.dados.itens[0].texto).toContain('MAT-2026-0147')
    }

    // Outra UBS não recebe
    for (const email of [JULIANA, RENATO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens.some((n) => n.destino === '/solicitacoes/caso-em-analise-fatima/caso')).toBe(false)
    }
  })

  it('Devolução notifica Profissionais ativos da UBS do Caso', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    const devolucao = servico.analise.devolver(carlos, {
      casoId: 'caso-em-analise-maria', // UBS Santa Esperança
      orientacoes: 'Manter acompanhamento quinzenal na UBS com técnicas de manejo de ansiedade.',
    })
    expect(devolucao.ok).toBe(true)

    for (const email of [JULIANA, RENATO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'DEVOLUCAO',
        destino: '/solicitacoes/caso-em-analise-maria/caso',
        lida: false,
      })
      expect(lista.dados.itens[0].texto).toContain('Devolução')
      expect(lista.dados.itens[0].texto).toContain('MAT-2026-0155')
    }

    const daLuana = servico.notificacoes.listar(entrarComo(servico, LUANA))
    expect(daLuana.ok).toBe(true)
    if (!daLuana.ok) return
    expect(daLuana.dados.itens.some((n) => n.destino === '/solicitacoes/caso-em-analise-maria/caso')).toBe(false)
  })

  it('conclusão do Caso notifica Profissionais ativos da UBS do Caso', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    const conclusao = servico.analise.concluir(carlos, 'caso-discutido-claudia')
    expect(conclusao.ok).toBe(true)

    for (const email of [JULIANA, RENATO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'CASO_CONCLUIDO',
        destino: '/solicitacoes/caso-discutido-claudia/caso',
        lida: false,
      })
      expect(lista.dados.itens[0].texto).toContain('concluiu')
      expect(lista.dados.itens[0].texto).toContain('MAT-2026-0137')
    }

    // Equipe e outra UBS não recebem notificação de conclusão
    for (const email of [CARLOS, ANA, LUANA, GUSTAVO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens.some((n) => n.tipo === 'CASO_CONCLUIDO' && n.destino === '/solicitacoes/caso-discutido-claudia/caso')).toBe(
        false,
      )
    }
  })
})

describe('notificações de Reunião e privacidade entre Casos (US 140, 141)', () => {
  it('agendar nova Reunião notifica Profissionais da UBS do Caso e Matriciadores da composição (não quem está fora)', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    const agendada = servico.reuniao.agendarNovaReuniao(carlos, {
      casoId: 'caso-em-analise-maria', // UBS Santa Esperança
      modalidade: 'REMOTO',
      local: '',
      data: '2026-04-22',
      inicio: '14:00',
      composicao: ['conta-ana-lima'], // Tiago fica fora
      caso: {
        horario: '14:00',
        duracaoEmMinutos: 60,
        participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
        objetivos: 'Discutir manejo de crises de pânico.',
      },
    })
    expect(agendada.ok).toBe(true)
    if (!agendada.ok) return
    const { reuniaoId } = agendada.dados

    // Profissionais da UBS Santa Esperança
    for (const email of [JULIANA, RENATO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'CASO_AGENDADO',
        destino: '/solicitacoes/caso-em-analise-maria/caso',
      })
      expect(lista.dados.itens[0].texto).toContain('22/04/2026')
      expect(lista.dados.itens[0].texto).toContain('14:00')
      expect(lista.dados.itens[0].texto).toContain('MAT-2026-0155')
    }

    // Ana Lima (na composição) recebe inclusão na composição
    const daAna = servico.notificacoes.listar(entrarComo(servico, ANA))
    expect(daAna.ok).toBe(true)
    if (!daAna.ok) return
    expect(daAna.dados.itens[0]).toMatchObject({
      tipo: 'INCLUIDO_NA_COMPOSICAO',
      destino: `/agenda/${reuniaoId}`,
    })
    expect(daAna.dados.itens[0].texto).toContain('22/04/2026')

    // Tiago (fora da composição) e Luana (outra UBS) não recebem
    for (const email of [TIAGO, LUANA]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens.some((n) => n.destino === `/agenda/${reuniaoId}` || n.destino === '/solicitacoes/caso-em-analise-maria/caso')).toBe(
        false,
      )
    }
  })

  it('incluir Caso na Reunião notifica a UBS do Caso incluído e os Matriciadores da composição, sem vazar à outra UBS', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    // reuniao-presencial-antonio já tem caso-reuniao-antonio (UBS Santa Esperança) e caso-reuniao-cicero (UBS Centro)
    const incluida = servico.reuniao.incluirCasoNaReuniao(helena, {
      casoId: 'caso-em-analise-irene', // UBS Centro
      reuniaoId: 'reuniao-presencial-antonio',
      caso: {
        horario: '11:00',
        duracaoEmMinutos: 45,
        participantes: { equipeDaUbs: true, usuario: true, familia: false, outros: null },
        objetivos: 'Pactuar cuidado pré-natal.',
      },
    })
    expect(incluida.ok).toBe(true)

    // Profissionais da UBS Centro recebem agendamento do Caso da Irene
    for (const email of [LUANA, FABIO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'CASO_AGENDADO',
        destino: '/solicitacoes/caso-em-analise-irene/caso',
      })
      expect(lista.dados.itens[0].texto).toContain('11:00')
      expect(lista.dados.itens[0].texto).toContain('MAT-2026-0144')
    }

    // Matriciadores da composição (Fernanda, Gustavo) recebem inclusão de Caso
    for (const email of [FERNANDA, GUSTAVO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'CASO_INCLUIDO_NA_REUNIAO',
        destino: '/agenda/reuniao-presencial-antonio',
      })
      expect(lista.dados.itens[0].texto).toContain('MAT-2026-0144')
    }

    // UBS Santa Esperança (tem outro Caso na mesma Reunião) NÃO recebe nada sobre Irene
    for (const email of [JULIANA, RENATO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens.some((n) => n.texto.includes('0144') || n.destino.includes('irene'))).toBe(false)
    }
  })

  it('alterar composição notifica somente Matriciadores novos incluídos', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    // reuniao-presencial-mateus tem apenas Ana Lima na composição; adicionamos Tiago Rocha
    const antesAna = servico.notificacoes.listar(entrarComo(servico, ANA))
    expect(antesAna.ok).toBe(true)
    const qtdAnaAntes = antesAna.ok ? antesAna.dados.itens.length : 0

    const alterada = servico.reuniao.alterarComposicao(carlos, {
      reuniaoId: 'reuniao-presencial-mateus',
      composicao: ['conta-ana-lima', 'conta-tiago-rocha'],
    })
    expect(alterada.ok).toBe(true)

    const doTiago = servico.notificacoes.listar(entrarComo(servico, TIAGO))
    expect(doTiago.ok).toBe(true)
    if (!doTiago.ok) return
    expect(doTiago.dados.itens[0]).toMatchObject({
      tipo: 'INCLUIDO_NA_COMPOSICAO',
      destino: '/agenda/reuniao-presencial-mateus',
    })

    // Ana Lima já estava na composição e não recebe notificação duplicada
    const depoisAna = servico.notificacoes.listar(entrarComo(servico, ANA))
    expect(depoisAna.ok).toBe(true)
    if (!depoisAna.ok) return
    expect(depoisAna.dados.itens).toHaveLength(qtdAnaAntes)
  })

  it('mudar horário de Caso notifica apenas a UBS daquele Caso', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    const alterada = servico.reuniao.alterarHorarioDoCaso(helena, {
      reuniaoId: 'reuniao-presencial-antonio',
      casoId: 'caso-reuniao-antonio', // UBS Santa Esperança
      horario: '09:15',
      duracaoEmMinutos: 45,
    })
    expect(alterada.ok).toBe(true)

    for (const email of [JULIANA, RENATO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'HORARIO_DO_CASO_ALTERADO',
        destino: '/solicitacoes/caso-reuniao-antonio/caso',
      })
      expect(lista.dados.itens[0].texto).toContain('09:15')
      expect(lista.dados.itens[0].texto).toContain('45 min')
    }

    // UBS Centro (tem Cícero na mesma Reunião) não é notificada
    const daLuana = servico.notificacoes.listar(entrarComo(servico, LUANA))
    expect(daLuana.ok).toBe(true)
    if (!daLuana.ok) return
    expect(daLuana.dados.itens.some((n) => n.tipo === 'HORARIO_DO_CASO_ALTERADO')).toBe(false)
  })

  it('reagendar Reunião notifica Matriciadores da composição e cada UBS apenas sobre o seu Caso (privacidade entre Casos)', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    const reagendada = servico.reuniao.reagendar(helena, {
      reuniaoId: 'reuniao-presencial-antonio',
      data: '2026-04-28',
    })
    expect(reagendada.ok).toBe(true)

    // UBS Santa Esperança vê apenas o Caso do Antônio (0153), sem citar Cícero (0145)
    for (const email of [JULIANA, RENATO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      const reag = lista.dados.itens.filter((n) => n.tipo === 'REUNIAO_REAGENDADA')
      expect(reag).toHaveLength(1)
      expect(reag[0]).toMatchObject({ destino: '/solicitacoes/caso-reuniao-antonio/caso' })
      expect(reag[0].texto).toContain('28/04/2026')
      expect(reag[0].texto).toContain('MAT-2026-0153')
      expect(reag[0].texto).not.toContain('0145')
      expect(reag[0].texto).not.toContain('C.B.L.')
    }

    // UBS Centro vê apenas o Caso do Cícero (0145), sem citar Antônio (0153)
    for (const email of [LUANA, FABIO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      const reag = lista.dados.itens.filter((n) => n.tipo === 'REUNIAO_REAGENDADA')
      expect(reag).toHaveLength(1)
      expect(reag[0]).toMatchObject({ destino: '/solicitacoes/caso-reuniao-cicero/caso' })
      expect(reag[0].texto).toContain('28/04/2026')
      expect(reag[0].texto).toContain('MAT-2026-0145')
      expect(reag[0].texto).not.toContain('0153')
      expect(reag[0].texto).not.toContain('A.P.')
    }

    // Matriciadores da composição (Fernanda, Gustavo) recebem reagendamento para /agenda/:reuniaoId
    for (const email of [FERNANDA, GUSTAVO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'REUNIAO_REAGENDADA',
        destino: '/agenda/reuniao-presencial-antonio',
      })
      expect(lista.dados.itens[0].texto).toContain('28/04/2026')
    }
  })

  it('retirar Caso notifica a UBS do Caso e os Matriciadores da composição; quando é o único Caso, avisa cancelamento', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    // 1. Retira Cícero (ainda sobra Antônio na Reunião)
    const primeira = servico.reuniao.retirarCaso(helena, {
      reuniaoId: 'reuniao-presencial-antonio',
      casoId: 'caso-reuniao-cicero',
    })
    expect(primeira.ok).toBe(true)

    const daLuana = servico.notificacoes.listar(entrarComo(servico, LUANA))
    expect(daLuana.ok).toBe(true)
    if (!daLuana.ok) return
    expect(daLuana.dados.itens[0]).toMatchObject({
      tipo: 'CASO_RETIRADO_DA_REUNIAO',
      destino: '/solicitacoes/caso-reuniao-cicero/caso',
    })
    expect(daLuana.dados.itens[0].texto).not.toContain('cancelada')

    const daFernanda1 = servico.notificacoes.listar(entrarComo(servico, FERNANDA))
    expect(daFernanda1.ok).toBe(true)
    if (!daFernanda1.ok) return
    expect(daFernanda1.dados.itens[0]).toMatchObject({
      tipo: 'CASO_RETIRADO_DA_REUNIAO',
      destino: '/agenda/reuniao-presencial-antonio',
    })

    // UBS Santa Esperança não recebeu nada sobre a retirada do Cícero
    const daJulianaAntes = servico.notificacoes.listar(entrarComo(servico, JULIANA))
    expect(daJulianaAntes.ok).toBe(true)
    if (!daJulianaAntes.ok) return
    expect(daJulianaAntes.dados.itens.some((n) => n.tipo === 'CASO_RETIRADO_DA_REUNIAO')).toBe(false)

    // 2. Retira Antônio (agora é o único Caso -> cancela a Reunião)
    const segunda = servico.reuniao.retirarCaso(helena, {
      reuniaoId: 'reuniao-presencial-antonio',
      casoId: 'caso-reuniao-antonio',
    })
    expect(segunda.ok).toBe(true)

    const daJuliana = servico.notificacoes.listar(entrarComo(servico, JULIANA))
    expect(daJuliana.ok).toBe(true)
    if (!daJuliana.ok) return
    expect(daJuliana.dados.itens[0]).toMatchObject({
      tipo: 'CASO_RETIRADO_DA_REUNIAO',
      destino: '/solicitacoes/caso-reuniao-antonio/caso',
    })
    expect(daJuliana.dados.itens[0].texto).toContain('cancelada')

    const daFernanda2 = servico.notificacoes.listar(entrarComo(servico, FERNANDA))
    expect(daFernanda2.ok).toBe(true)
    if (!daFernanda2.ok) return
    expect(daFernanda2.dados.itens[0]).toMatchObject({
      tipo: 'REUNIAO_CANCELADA',
      destino: '/agenda/reuniao-presencial-antonio',
    })
  })

  it('cancelar Reunião notifica Matriciadores da composição e cada UBS apenas sobre o seu Caso (privacidade entre Casos)', () => {
    const servico = criarServicoDeTeste()
    const helena = entrarComo(servico, HELENA)

    const cancelada = servico.reuniao.cancelar(helena, 'reuniao-presencial-antonio')
    expect(cancelada.ok).toBe(true)

    // UBS Santa Esperança: apenas Antônio
    const daJuliana = servico.notificacoes.listar(entrarComo(servico, JULIANA))
    expect(daJuliana.ok).toBe(true)
    if (!daJuliana.ok) return
    const cancJuliana = daJuliana.dados.itens.filter((n) => n.tipo === 'REUNIAO_CANCELADA')
    expect(cancJuliana).toHaveLength(1)
    expect(cancJuliana[0]).toMatchObject({ destino: '/solicitacoes/caso-reuniao-antonio/caso' })
    expect(cancJuliana[0].texto).toContain('MAT-2026-0153')
    expect(cancJuliana[0].texto).not.toContain('0145')

    // UBS Centro: apenas Cícero (sem citar Antônio)
    const daLuana = servico.notificacoes.listar(entrarComo(servico, LUANA))
    expect(daLuana.ok).toBe(true)
    if (!daLuana.ok) return
    const cancCicero = daLuana.dados.itens.filter((n) => n.tipo === 'REUNIAO_CANCELADA' && n.destino === '/solicitacoes/caso-reuniao-cicero/caso')
    expect(cancCicero).toHaveLength(1)
    expect(cancCicero[0].texto).toContain('MAT-2026-0145')
    expect(cancCicero[0].texto).not.toContain('0153')
    expect(daLuana.dados.itens.some((n) => n.destino === '/solicitacoes/caso-reuniao-antonio/caso')).toBe(false)

    // Matriciadores da composição (Fernanda, Gustavo)
    for (const email of [FERNANDA, GUSTAVO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'REUNIAO_CANCELADA',
        destino: '/agenda/reuniao-presencial-antonio',
      })
    }
  })

  it('marcar Caso como não discutido notifica Profissionais ativos da UBS do Caso', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    expect(servico.reuniao.iniciar(carlos, 'reuniao-presencial-mateus').ok).toBe(true)
    expect(
      servico.reuniao.marcarNaoDiscutido(carlos, {
        reuniaoId: 'reuniao-presencial-mateus',
        casoId: 'caso-reuniao-mateus',
      }).ok,
    ).toBe(true)

    for (const email of [JULIANA, RENATO]) {
      const lista = servico.notificacoes.listar(entrarComo(servico, email))
      expect(lista.ok).toBe(true)
      if (!lista.ok) return
      expect(lista.dados.itens[0]).toMatchObject({
        tipo: 'CASO_NAO_DISCUTIDO',
        destino: '/solicitacoes/caso-reuniao-mateus/caso',
      })
      expect(lista.dados.itens[0].texto).toContain('não discutido')
      expect(lista.dados.itens[0].texto).toContain('MAT-2026-0139')
    }

    // Outra UBS não recebe notificação sobre o Caso do Mateus
    const daLuana = servico.notificacoes.listar(entrarComo(servico, LUANA))
    expect(daLuana.ok).toBe(true)
    if (!daLuana.ok) return
    expect(daLuana.dados.itens.some((n) => n.destino === '/solicitacoes/caso-reuniao-mateus/caso')).toBe(false)
  })
})

describe('dados de demonstração de notificações (ordem 90)', () => {
  it('carrega notificações coerentes com os Casos e Reuniões de demonstração para UBS, Referência e Matriciador', () => {
    const servico = criarServicoDeTeste()

    const daJuliana = servico.notificacoes.listar(entrarComo(servico, JULIANA))
    expect(daJuliana.ok).toBe(true)
    if (!daJuliana.ok) return
    expect(daJuliana.dados.naoLidas).toBe(2)
    expect(daJuliana.dados.itens).toHaveLength(4)
    expect(daJuliana.dados.itens.map((n) => [n.tipo, n.lida])).toEqual([
      ['CASO_AGENDADO', false],
      ['PEDIDO_DE_INFORMACOES', false],
      ['DEVOLUCAO', true],
      ['CASO_CONCLUIDO', true],
    ])

    const doCarlos = servico.notificacoes.listar(entrarComo(servico, CARLOS))
    expect(doCarlos.ok).toBe(true)
    if (!doCarlos.ok) return
    expect(doCarlos.dados.naoLidas).toBe(2)
    expect(doCarlos.dados.itens.every((n) => n.tipo === 'ENVIO_RECEBIDO')).toBe(true)

    const daAna = servico.notificacoes.listar(entrarComo(servico, ANA))
    expect(daAna.ok).toBe(true)
    if (!daAna.ok) return
    expect(daAna.dados.naoLidas).toBe(3)
    expect(daAna.dados.itens.some((n) => n.tipo === 'INCLUIDO_NA_COMPOSICAO' && n.destino === '/agenda/reuniao-presencial-mateus')).toBe(true)

    const daLuana = servico.notificacoes.listar(entrarComo(servico, LUANA))
    expect(daLuana.ok).toBe(true)
    if (!daLuana.ok) return
    expect(daLuana.dados.naoLidas).toBe(2)
  })
})
