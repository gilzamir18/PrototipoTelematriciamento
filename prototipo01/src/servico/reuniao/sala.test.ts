import { describe, expect, it } from 'vitest'
import type { Servico } from '@/servico'
import { criarArmazenamentoEmMemoria } from '@/servico/armazenamento'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const CARLOS = 'carlos.gomes@exemplo.org' // Profissional de Referência do CAPS Geral Norte
const ANA = 'ana.lima@exemplo.org' // Matriciadora da composição
const TIAGO = 'tiago.rocha@exemplo.org' // Matriciador do CAPS Geral Norte, fora da composição
const HELENA = 'helena.vasconcelos@exemplo.org' // Profissional de Referência de outra Equipe (CAPS AD Norte)
const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê
const RENATO = 'renato.farias@exemplo.org' // UBS Santa Esperança, eSF Jacarandá
const FABIO = 'fabio.nogueira@exemplo.org' // UBS Centro, eSF Buriti
const LUANA = 'luana.prado@exemplo.org' // UBS Centro, eSF Aroeira
const PAULO = 'paulo.mendes@exemplo.org' // Coordenador da RAPS
const MARTA = 'marta.ribeiro@exemplo.org' // Administradora do sistema

/** Casos em análise no CAPS Geral Norte: Maria (UBS Santa Esperança, eSF Jacarandá → Renato) e José (UBS Centro, eSF Buriti → Fábio). */
const MARIA = 'caso-em-analise-maria'
const JOSE = 'caso-em-analise-jose'

/** Agenda uma Reunião remota para hoje (16/04/2026) às 14h com dois Casos de duas UBS. */
function criarReuniaoRemotaDeHoje(servico: Servico, opcoes?: { equipeDaUbsMaria?: boolean }) {
  const carlos = entrarComo(servico, CARLOS)
  const criada = servico.reuniao.agendarNovaReuniao(carlos, {
    casoId: MARIA,
    modalidade: 'REMOTO',
    local: '',
    data: '2026-04-16',
    inicio: '14:00',
    composicao: ['conta-ana-lima'],
    caso: {
      horario: '14:25',
      duracaoEmMinutos: 45,
      participantes: { equipeDaUbs: opcoes?.equipeDaUbsMaria ?? true, usuario: true, familia: false, outros: null },
      objetivos: 'Discutir manejo clínico;\nPactuar acompanhamento compartilhado.',
    },
  })
  if (!criada.ok) throw new Error(criada.erro.mensagem)
  const reuniaoId = criada.dados.reuniaoId
  const incluida = servico.reuniao.incluirCasoNaReuniao(carlos, {
    casoId: JOSE,
    reuniaoId,
    caso: {
      horario: '15:25',
      duracaoEmMinutos: 45,
      participantes: { equipeDaUbs: true, usuario: false, familia: true, outros: null },
      objetivos: 'Avaliar ajuste de conduta na APS.',
    },
  })
  if (!incluida.ok) throw new Error(incluida.erro.mensagem)
  return reuniaoId
}

function preencherRegistroMinimo(servico: Servico, email: string, casoId: string) {
  const salvo = servico.registro.salvarRascunho(entrarComo(servico, email), {
    casoId,
    secoes: {
      discussao: { sintese: 'Síntese clínica.', consensos: 'Conduta pactuada.' },
      encaminhamentos: {
        itens: [{ responsavel: 'APS', acao: 'Acompanhamento quinzenal.', prazo: '2026-04-16' }],
        compartilhadoComUsuario: 'NAO',
        validacao: { usuario: false, familia: false, outro: null },
      },
      participacao: {
        participou: 'SIM',
        formas: ['SINCRONA'],
        contribuicoes: 'Concordou com o plano.',
        pactuacao: 'SIM',
        observacoes: '',
      },
      encerramento: { construirPts: 'SIM', novoMatriciamento: 'A_DEFINIR' },
    },
  })
  if (!salvo.ok) throw new Error(salvo.erro.mensagem)
}

describe('acesso da Equipe à sala do telematriciamento (US 107)', () => {
  it('antes de iniciar a Reunião remota, a Equipe vê estado de espera com opção de iniciar', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)

    const resultado = servico.reuniao.salaDaReuniao(entrarComo(servico, CARLOS), reuniaoId)

    expect(resultado).toMatchObject({
      ok: true,
      dados: {
        acesso: 'AGUARDANDO',
        papel: 'EQUIPE',
        reuniaoId,
        estadoDaReuniao: 'AGENDADA',
        iniciar: { disponivel: true },
        caso: null,
      },
    })
  })

  it('enquanto a Reunião remota está em andamento, a Equipe entra e permanece na sala mesmo sem Caso aberto', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)
    servico.reuniao.iniciar(entrarComo(servico, CARLOS), reuniaoId)

    for (const email of [CARLOS, ANA]) {
      const resultado = servico.reuniao.salaDaReuniao(entrarComo(servico, email), reuniaoId)
      expect(resultado).toMatchObject({
        ok: true,
        dados: {
          acesso: 'NA_SALA',
          papel: 'EQUIPE',
          reuniaoId,
          estadoDaReuniao: 'EM_ANDAMENTO',
          inicioDoCronometro: '2026-04-16T13:00:00.000Z',
          casoEmDiscussao: null,
          participantes: [
            { contaId: 'conta-carlos-gomes', nome: 'Carlos Gomes', iniciais: 'CG', unidade: 'CAPS Geral Norte', papel: 'EQUIPE' },
            { contaId: 'conta-ana-lima', nome: 'Ana Lima', iniciais: 'AL', unidade: 'CAPS Geral Norte', papel: 'EQUIPE' },
          ],
          andamento: {
            casoEmDiscussao: null,
          },
        },
      })
    }
  })

  it('Reunião presencial não tem sala virtual (REUNIAO_NAO_REMOTA)', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, CARLOS), 'reuniao-presencial-mateus')).toMatchObject({
      ok: false,
      erro: { codigo: 'REUNIAO_NAO_REMOTA' },
    })
  })

  it('Reunião inexistente devolve NAO_ENCONTRADO', () => {
    const servico = criarServicoDeTeste()

    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, CARLOS), 'reuniao-inexistente')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })
})

describe('privacidade por Caso para a UBS em cada momento (US 108–110, 123; ADR 0009)', () => {
  it('antes de iniciar e antes de abrir o Caso, a UBS vê mensagem de espera sem nenhum dado dos outros Casos', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)

    // Reunião ainda AGENDADA.
    const antesDeIniciar = servico.reuniao.salaDaReuniao(entrarComo(servico, FABIO), reuniaoId)
    expect(antesDeIniciar).toMatchObject({
      ok: true,
      dados: {
        acesso: 'AGUARDANDO',
        papel: 'UBS',
        horarioPrevisto: '15:25',
        iniciar: null,
        caso: { casoId: JOSE, horario: '15:25', fim: '16:10', situacao: 'AGUARDANDO' },
      },
    })
    expect(JSON.stringify(antesDeIniciar)).not.toMatch(/caso-em-analise-maria|0155|14:25|14:00|Renato|Santa Esperança/)

    // Equipe inicia a Reunião e abre o Caso da Maria (UBS Santa Esperança): Fábio (UBS Centro) continua na espera!
    servico.reuniao.iniciar(entrarComo(servico, CARLOS), reuniaoId)
    servico.reuniao.abrirDiscussao(entrarComo(servico, CARLOS), { reuniaoId, casoId: MARIA })

    const duranteOutroCaso = servico.reuniao.salaDaReuniao(entrarComo(servico, FABIO), reuniaoId)
    expect(duranteOutroCaso).toMatchObject({
      ok: true,
      dados: {
        acesso: 'AGUARDANDO',
        papel: 'UBS',
        mensagem: expect.stringContaining('ainda vai abrir'),
        caso: { casoId: JOSE, situacao: 'AGUARDANDO' },
      },
    })
    expect(JSON.stringify(duranteOutroCaso)).not.toMatch(/caso-em-analise-maria|0155|14:25|Renato|Santa Esperança|M\.S\.S\./)
  })

  it('quando o Caso entra em discussão, só os participantes dele entram na sala e veem Informações e participantes presentes', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)
    servico.reuniao.iniciar(entrarComo(servico, CARLOS), reuniaoId)
    servico.reuniao.abrirDiscussao(entrarComo(servico, CARLOS), { reuniaoId, casoId: MARIA })

    const salaDoRenato = servico.reuniao.salaDaReuniao(entrarComo(servico, RENATO), reuniaoId)
    expect(salaDoRenato).toMatchObject({
      ok: true,
      dados: {
        acesso: 'NA_SALA',
        papel: 'UBS',
        andamento: null,
        participantes: [
          { nome: 'Carlos Gomes', iniciais: 'CG', unidade: 'CAPS Geral Norte', papel: 'EQUIPE' },
          { nome: 'Ana Lima', iniciais: 'AL', unidade: 'CAPS Geral Norte', papel: 'EQUIPE' },
          { nome: 'Renato Farias', iniciais: 'RF', unidade: 'UBS Santa Esperança', papel: 'UBS' },
        ],
        casoEmDiscussao: {
          casoId: MARIA,
          protocolo: 'MAT-2026-0155',
          ubs: 'UBS Santa Esperança',
          esf: 'eSF Jacarandá',
          itensDaPauta: ['Discutir manejo clínico', 'Pactuar acompanhamento compartilhado.'],
          outrosParticipantes: { usuario: true, familia: false, outros: null },
        },
      },
    })
    // Privacidade: não vaza nada do outro Caso (José / UBS Centro / Fábio) nem usuarioSusId.
    const texto = JSON.stringify(salaDoRenato)
    expect(texto).not.toMatch(/caso-em-analise-jose|0146|15:25|Fábio|UBS Centro|usuario-maria/)

    // A Equipe vê os mesmos presentes (Equipe + Renato) + a pauta completa da Reunião.
    const salaDaEquipe = servico.reuniao.salaDaReuniao(entrarComo(servico, ANA), reuniaoId)
    expect(salaDaEquipe).toMatchObject({
      ok: true,
      dados: {
        acesso: 'NA_SALA',
        papel: 'EQUIPE',
        participantes: [
          { nome: 'Carlos Gomes', papel: 'EQUIPE' },
          { nome: 'Ana Lima', papel: 'EQUIPE' },
          { nome: 'Renato Farias', papel: 'UBS' },
        ],
        casoEmDiscussao: { casoId: MARIA },
        andamento: { casoEmDiscussao: MARIA },
      },
    })
  })

  it('ao encerrar o Caso, a UBS vê "A chamada foi encerrada" e sai; a Equipe continua na sala e abre o próximo Caso', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)
    servico.reuniao.iniciar(entrarComo(servico, CARLOS), reuniaoId)
    servico.reuniao.abrirDiscussao(entrarComo(servico, CARLOS), { reuniaoId, casoId: MARIA })
    preencherRegistroMinimo(servico, RENATO, MARIA)
    servico.reuniao.encerrarCaso(entrarComo(servico, CARLOS), { reuniaoId, casoId: MARIA })

    // Renato (UBS do Caso encerrado) vê "A chamada foi encerrada".
    const renatoDepois = servico.reuniao.salaDaReuniao(entrarComo(servico, RENATO), reuniaoId)
    expect(renatoDepois).toMatchObject({
      ok: true,
      dados: {
        acesso: 'ENCERRADA',
        papel: 'UBS',
        titulo: 'A chamada foi encerrada',
        caso: { casoId: MARIA, situacao: 'ENCERRADO', construirPts: 'SIM' },
      },
    })

    // Equipe continua NA_SALA, agora só com a Equipe presente e sem Caso em discussão.
    const equipeEntreCasos = servico.reuniao.salaDaReuniao(entrarComo(servico, CARLOS), reuniaoId)
    expect(equipeEntreCasos).toMatchObject({
      ok: true,
      dados: {
        acesso: 'NA_SALA',
        papel: 'EQUIPE',
        casoEmDiscussao: null,
        participantes: [
          { nome: 'Carlos Gomes', papel: 'EQUIPE' },
          { nome: 'Ana Lima', papel: 'EQUIPE' },
        ],
      },
    })

    // Equipe abre o segundo Caso (José): Fábio entra, Renato continua vendo "A chamada foi encerrada"!
    servico.reuniao.abrirDiscussao(entrarComo(servico, CARLOS), { reuniaoId, casoId: JOSE })

    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, FABIO), reuniaoId)).toMatchObject({
      ok: true,
      dados: {
        acesso: 'NA_SALA',
        papel: 'UBS',
        casoEmDiscussao: { casoId: JOSE },
        participantes: [
          { nome: 'Carlos Gomes', papel: 'EQUIPE' },
          { nome: 'Ana Lima', papel: 'EQUIPE' },
          { nome: 'Fábio Nogueira', iniciais: 'FN', unidade: 'UBS Centro', papel: 'UBS' },
        ],
      },
    })
    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, RENATO), reuniaoId)).toMatchObject({
      ok: true,
      dados: { acesso: 'ENCERRADA', titulo: 'A chamada foi encerrada', caso: { casoId: MARIA } },
    })
  })

  it('quando o Caso da UBS é marcado como não discutido e a Reunião é encerrada, UBS e Equipe veem encerramento', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)
    const carlos = entrarComo(servico, CARLOS)
    servico.reuniao.iniciar(carlos, reuniaoId)
    servico.reuniao.abrirDiscussao(carlos, { reuniaoId, casoId: MARIA })
    preencherRegistroMinimo(servico, CARLOS, MARIA)
    servico.reuniao.encerrarCaso(carlos, { reuniaoId, casoId: MARIA })
    servico.reuniao.marcarNaoDiscutido(carlos, { reuniaoId, casoId: JOSE })

    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, FABIO), reuniaoId)).toMatchObject({
      ok: true,
      dados: {
        acesso: 'ENCERRADA',
        papel: 'UBS',
        titulo: 'A chamada foi encerrada',
        mensagem: expect.stringContaining('não discutido'),
        caso: { casoId: JOSE, situacao: 'NAO_DISCUTIDO' },
      },
    })

    servico.reuniao.salvarAta(carlos, {
      reuniaoId,
      presentes: ['conta-carlos-gomes', 'conta-ana-lima'],
      textoGeral: 'Reunião remota concluída.',
    })
    servico.reuniao.encerrarReuniao(carlos, reuniaoId)

    expect(servico.reuniao.salaDaReuniao(carlos, reuniaoId)).toMatchObject({
      ok: true,
      dados: { acesso: 'ENCERRADA', papel: 'EQUIPE', estadoDaReuniao: 'REALIZADA' },
    })
  })
})

describe('permissões de acesso à sala (privacidade)', () => {
  it.each([
    ['Matriciador fora da composição', TIAGO],
    ['Profissional de Referência de outra Equipe', HELENA],
    ['Profissional da UBS da mesma UBS, mas outra eSF sem Caso na Reunião', JULIANA],
    ['Profissional da UBS de outra eSF da UBS Centro sem Caso na Reunião', LUANA],
    ['Coordenador da RAPS', PAULO],
    ['Administrador do sistema', MARTA],
  ])('%s recebe SEM_PERMISSAO', (_quem, email) => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)
    servico.reuniao.iniciar(entrarComo(servico, CARLOS), reuniaoId)
    servico.reuniao.abrirDiscussao(entrarComo(servico, CARLOS), { reuniaoId, casoId: MARIA })

    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, email), reuniaoId)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('Profissional da UBS cuja eSF não foi marcada em "Equipe da UBS" recebe SEM_PERMISSAO', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico, { equipeDaUbsMaria: false })
    servico.reuniao.iniciar(entrarComo(servico, CARLOS), reuniaoId)
    servico.reuniao.abrirDiscussao(entrarComo(servico, CARLOS), { reuniaoId, casoId: MARIA })

    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, RENATO), reuniaoId)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })

  it('sessão encerrada recebe SESSAO_INVALIDA', () => {
    const armazenamento = criarArmazenamentoEmMemoria()
    const servico = criarServicoDeTeste({ armazenamento })
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)
    const sessao = entrarComo(servico, RENATO)
    servico.autenticacao.sair(sessao)

    expect(servico.reuniao.salaDaReuniao(sessao, reuniaoId)).toMatchObject({
      ok: false,
      erro: { codigo: 'SESSAO_INVALIDA' },
    })
  })
})

describe('dados de demonstração da Reunião remota (US 145)', () => {
  const REMOTA = 'reuniao-remota-beatriz'
  const BEATRIZ = 'caso-sala-beatriz'
  const DIEGO = 'caso-sala-diego'
  const ELIANE = 'caso-sala-eliane'

  it('existe uma Reunião remota agendada hoje às 14h com 3 Casos de 2 UBS (14:25, 15:25 e 16:25) e Anexo no primeiro Caso', () => {
    const servico = criarServicoDeTeste()
    const carlos = entrarComo(servico, CARLOS)

    expect(servico.reuniao.andamentoDaReuniao(carlos, REMOTA)).toMatchObject({
      ok: true,
      dados: {
        iniciar: { disponivel: true },
        reuniao: {
          estado: 'AGENDADA',
          modalidade: 'REMOTO',
          data: '2026-04-16',
          inicio: '14:00',
          fimPrevisto: '17:10',
          local: null,
          casos: [
            { casoId: BEATRIZ, protocolo: 'MAT-2026-0134', ubs: 'UBS Santa Esperança', horario: '14:25', fim: '15:10' },
            { casoId: DIEGO, protocolo: 'MAT-2026-0135', ubs: 'UBS Centro', horario: '15:25', fim: '16:10' },
            { casoId: ELIANE, protocolo: 'MAT-2026-0133', ubs: 'UBS Santa Esperança', horario: '16:25', fim: '17:10' },
          ],
        },
      },
    })

    // Ao iniciar e abrir Beatriz, Juliana entra com Anexo e pauta; Luana e Renato ficam na espera; Tiago não tem permissão.
    servico.reuniao.iniciar(carlos, REMOTA)
    servico.reuniao.abrirDiscussao(carlos, { reuniaoId: REMOTA, casoId: BEATRIZ })

    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, JULIANA), REMOTA)).toMatchObject({
      ok: true,
      dados: {
        acesso: 'NA_SALA',
        casoEmDiscussao: {
          casoId: BEATRIZ,
          anexos: [{ nome: 'genograma-bns.pdf', categoria: 'GENOGRAMA' }],
          itensDaPauta: expect.arrayContaining([expect.stringContaining('puerpério')]),
        },
      },
    })
    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, LUANA), REMOTA)).toMatchObject({
      ok: true,
      dados: { acesso: 'AGUARDANDO', caso: { casoId: DIEGO } },
    })
    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, RENATO), REMOTA)).toMatchObject({
      ok: true,
      dados: { acesso: 'AGUARDANDO', caso: { casoId: ELIANE } },
    })
    expect(servico.reuniao.salaDaReuniao(entrarComo(servico, TIAGO), REMOTA)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
  })
})

describe('quem vê "Acessar sala do telematriciamento" na Agenda e no Caso (podeAcessarSala)', () => {
  const daAgenda = (servico: Servico, email: string, reuniaoId: string) => {
    const agenda = servico.reuniao.agenda(entrarComo(servico, email))
    if (!agenda.ok) throw new Error(agenda.erro.mensagem)
    return agenda.dados.find((reuniao) => reuniao.reuniaoId === reuniaoId)
  }

  it('com a Reunião remota agendada, só os participantes da UBS de cada Caso podem ir para a sala', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)

    expect(daAgenda(servico, CARLOS, reuniaoId)?.podeAcessarSala).toBe(false)
    expect(daAgenda(servico, RENATO, reuniaoId)?.casos.map((caso) => [caso.casoId, caso.podeAcessarSala])).toEqual([[MARIA, true]])
    expect(daAgenda(servico, JULIANA, reuniaoId)?.casos.map((caso) => caso.podeAcessarSala)).toEqual([false])
    expect(daAgenda(servico, FABIO, reuniaoId)?.casos.map((caso) => [caso.casoId, caso.podeAcessarSala])).toEqual([[JOSE, true]])
    expect(daAgenda(servico, LUANA, reuniaoId)?.casos.map((caso) => caso.podeAcessarSala)).toEqual([false])

    const doCaso = servico.reuniao.agendamentoDoCaso(entrarComo(servico, RENATO), MARIA)
    expect(doCaso.ok && doCaso.dados?.casos[0].podeAcessarSala).toBe(true)
  })

  it('com a Reunião em andamento, a Equipe da Reunião pode entrar; nenhum Caso abre a sala para a Equipe', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)
    servico.reuniao.iniciar(entrarComo(servico, CARLOS), reuniaoId)

    for (const email of [CARLOS, ANA]) {
      const reuniao = daAgenda(servico, email, reuniaoId)
      expect(reuniao?.podeAcessarSala).toBe(true)
      expect(reuniao?.casos.every((caso) => !caso.podeAcessarSala)).toBe(true)
    }
    expect(daAgenda(servico, TIAGO, reuniaoId)).toBeUndefined()
    expect(daAgenda(servico, RENATO, reuniaoId)?.podeAcessarSala).toBe(false)
  })

  it('sem "Equipe da UBS" marcada, a UBS do Caso não vai para a sala', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico, { equipeDaUbsMaria: false })

    expect(daAgenda(servico, RENATO, reuniaoId)?.casos.map((caso) => caso.podeAcessarSala)).toEqual([false])
  })

  it('na Reunião presencial, ninguém vê a sala', () => {
    const servico = criarServicoDeTeste()
    const reuniao = daAgenda(servico, CARLOS, 'reuniao-presencial-mateus')
    servico.reuniao.iniciar(entrarComo(servico, CARLOS), 'reuniao-presencial-mateus')

    expect(reuniao?.podeAcessarSala).toBe(false)
    expect(daAgenda(servico, CARLOS, 'reuniao-presencial-mateus')?.podeAcessarSala).toBe(false)
    expect(daAgenda(servico, JULIANA, 'reuniao-presencial-mateus')?.casos.every((caso) => !caso.podeAcessarSala)).toBe(true)
  })
})

describe('a UBS não deduz quantos Casos a Reunião tem (spec "Privacidade entre Casos")', () => {
  it('a UBS não recebe o início nem o fim reais da Reunião inteira, só os do seu Caso', () => {
    const servico = criarServicoDeTeste()
    const reuniaoId = criarReuniaoRemotaDeHoje(servico)
    const carlos = entrarComo(servico, CARLOS)
    servico.reuniao.iniciar(carlos, reuniaoId)
    servico.reuniao.abrirDiscussao(carlos, { reuniaoId, casoId: MARIA })

    const daEquipe = servico.reuniao.agenda(carlos)
    const daUbs = servico.reuniao.agenda(entrarComo(servico, RENATO))
    const reuniaoDaEquipe = daEquipe.ok ? daEquipe.dados.find((r) => r.reuniaoId === reuniaoId) : undefined
    const reuniaoDaUbs = daUbs.ok ? daUbs.dados.find((r) => r.reuniaoId === reuniaoId) : undefined

    expect(reuniaoDaEquipe?.inicioReal).not.toBeNull()
    expect(reuniaoDaUbs).toMatchObject({ inicioReal: null, fimReal: null, fimPrevisto: null })
    expect(reuniaoDaUbs?.casos[0].inicioReal).not.toBeNull()
  })
})
