import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê (Região Norte)
const RENATO = 'renato.farias@exemplo.org' // UBS Santa Esperança, eSF Jacarandá
const LUANA = 'luana.prado@exemplo.org' // UBS Centro, eSF Aroeira

type Servico = ReturnType<typeof criarServicoDeTeste>

function casosDaUbs(servico: Servico, email: string) {
  const lista = servico.caso.casosDaUbs(entrarComo(servico, email))
  if (!lista.ok) throw new Error(lista.erro.mensagem)
  return lista.dados
}

describe('Casos da UBS (Minhas Solicitações e Acompanhar Casos)', () => {
  it('o Profissional da UBS vê os Casos da sua UBS, de todas as eSF, e nenhum de outra UBS', () => {
    const servico = criarServicoDeTeste()

    const ids = casosDaUbs(servico, JULIANA).map((caso) => caso.casoId)

    expect(ids).toContain('caso-enviado-raimunda') // eSF Ipê, da própria Conta
    expect(ids).toContain('caso-enviado-joao') // eSF Jacarandá, de outra eSF da mesma UBS
    expect(ids).toContain('caso-rascunho-antonio')
    expect(ids).not.toContain('caso-rascunho-francisca') // UBS Centro
    expect(casosDaUbs(servico, RENATO).map((caso) => caso.casoId)).toEqual(ids)
    const daUbsCentro = casosDaUbs(servico, LUANA).map((caso) => caso.casoId)
    expect(daUbsCentro).toContain('caso-rascunho-francisca')
    expect(daUbsCentro.filter((id) => ids.includes(id))).toEqual([])
  })
})

describe('estado em linguagem simples e próxima ação da UBS', () => {
  it('os dados de demonstração da UBS Santa Esperança têm Casos em todos os estados, com o rótulo da pág. 10', () => {
    const servico = criarServicoDeTeste()

    const porRotulo = Object.fromEntries(
      casosDaUbs(servico, JULIANA).map((caso) => [caso.rotuloDoEstado, caso.proximaAcao]),
    )

    expect(porRotulo).toEqual({
      Rascunho: 'Completar e enviar a Solicitação',
      Enviada: 'Aguardar a Equipe de matriciamento abrir o Caso',
      'Em análise': 'Aguardar o retorno da Equipe de matriciamento',
      'Aguardando sua resposta': 'Responder ao pedido de informações da Equipe',
      'Reunião agendada': 'Participar da Reunião de matriciamento',
      'Em acompanhamento': 'Cumprir os Encaminhamentos pactuados',
      Concluída: null,
      Devolvida: 'Seguir as orientações da Equipe',
    })
  })

  it('a linha mostra data, tema (a síntese da Solicitação), Usuário(a) por iniciais e idade, e protocolo', () => {
    const servico = criarServicoDeTeste()

    const raimunda = casosDaUbs(servico, JULIANA).find((caso) => caso.casoId === 'caso-enviado-raimunda')

    expect(raimunda).toEqual({
      casoId: 'caso-enviado-raimunda',
      estado: 'ENVIADO',
      motivoDaConclusao: null,
      rotuloDoEstado: 'Enviada',
      proximaAcao: 'Aguardar a Equipe de matriciamento abrir o Caso',
      protocolo: 'MAT-2026-0157',
      dataDaSolicitacao: '2026-04-12',
      tema: 'Usuária com ansiedade e luto; foco na adesão ao tratamento e na rede de apoio.',
      usuarioSus: 'R.C.B. (55 anos)',
      esf: 'eSF Ipê',
      alteradoEm: '2026-04-15T15:24:00.000Z',
    })
  })

  it('sem síntese, o tema é o Motivo do matriciamento; sem nenhum dos dois, fica vazio', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const comMotivo = servico.caso.salvarIdentificacao(sessao, { identificacao: { motivo: 'Discutir o caso.' } })
    const vazio = servico.caso.salvarIdentificacao(sessao, { identificacao: {} })
    if (!comMotivo.ok || !vazio.ok) throw new Error('rascunho não salvo')

    const lista = casosDaUbs(servico, JULIANA)

    expect(lista.find((caso) => caso.casoId === comMotivo.dados.casoId)?.tema).toBe('Discutir o caso.')
    expect(lista.find((caso) => caso.casoId === vazio.dados.casoId)?.tema).toBeNull()
  })
})

describe('Caso aberto pela UBS, só para leitura', () => {
  it('abre um Caso enviado por outra eSF da UBS com o cabeçalho da pág. 18 e a Solicitação inteira', () => {
    const servico = criarServicoDeTeste()

    const aberto = servico.caso.abrirCasoDaUbs(entrarComo(servico, JULIANA), 'caso-enviado-joao')

    expect(aberto).toMatchObject({
      ok: true,
      dados: {
        casoId: 'caso-enviado-joao',
        estado: 'ENVIADO',
        rotuloDoEstado: 'Enviada',
        proximaAcao: 'Aguardar a Equipe de matriciamento abrir o Caso',
        protocolo: 'MAT-2026-0156',
        ubs: { id: 'ubs-santa-esperanca', nome: 'UBS Santa Esperança' },
        esf: { id: 'esf-jacaranda', nome: 'eSF Jacarandá' },
        equipe: { id: 'equipe-caps-i-norte', nome: 'CAPS i Norte' },
        usuarioSus: { iniciais: 'J.P.A.', idade: 14 },
        dataDaSolicitacao: '2026-04-11',
        enviadoEm: '2026-04-13T13:00:00.000Z',
        classificacaoDeRisco: 'MEDIO',
        solicitacao: {
          historia: { fatorDesencadeante: 'Mudança de escola e entrada do padrasto na casa.' },
          familiaETerritorio: { configuracaoFamiliar: 'Mãe (38 anos), padrasto (42 anos) e o adolescente.' },
          avaliacao: { necessidadesDeApoio: ['DISCUSSAO_CLINICA', 'ORIENTACOES_TECNICO_PEDAGOGICAS'] },
          participacao: { participacaoDaPessoa: 'PARCIALMENTE', participacaoDaFamilia: 'SIM' },
        },
      },
    })
  })

  it('abrir pela UBS não muda o Caso: ele continua "Enviada" para a Equipe abrir', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    const antes = servico.caso.casosDaUbs(sessao)

    servico.caso.abrirCasoDaUbs(sessao, 'caso-enviado-raimunda')

    expect(servico.caso.casosDaUbs(sessao)).toEqual(antes)
  })

  it('Caso de outra UBS: sem permissão; Caso inexistente: não encontrado', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, LUANA)

    expect(servico.caso.abrirCasoDaUbs(sessao, 'caso-enviado-raimunda')).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    expect(servico.caso.abrirCasoDaUbs(sessao, 'caso-nao-existe')).toMatchObject({
      ok: false,
      erro: { codigo: 'NAO_ENCONTRADO' },
    })
  })

  it.each([
    ['Profissional de Referência', 'carlos.gomes@exemplo.org'],
    ['Matriciador', 'ana.lima@exemplo.org'],
    ['Coordenador da RAPS', 'paulo.mendes@exemplo.org'],
    ['Administrador do sistema', 'marta.ribeiro@exemplo.org'],
  ])('%s não usa a lista nem o Caso da UBS', (_perfil, email) => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, email)
    const semPermissao = { ok: false, erro: { codigo: 'SEM_PERMISSAO' } }

    expect(servico.caso.casosDaUbs(sessao)).toMatchObject(semPermissao)
    expect(servico.caso.abrirCasoDaUbs(sessao, 'caso-enviado-raimunda')).toMatchObject(semPermissao)
  })

  it('sessão encerrada não lista nem abre Caso', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    servico.autenticacao.sair(sessao)
    const sessaoInvalida = { ok: false, erro: { codigo: 'SESSAO_INVALIDA' } }

    expect(servico.caso.casosDaUbs(sessao)).toMatchObject(sessaoInvalida)
    expect(servico.caso.abrirCasoDaUbs(sessao, 'caso-enviado-raimunda')).toMatchObject(sessaoInvalida)
  })
})

describe('dados de demonstração do acompanhamento', () => {
  it('todo Caso já enviado tem protocolo e a Solicitação completa nas 6 etapas, como o Envio exige', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    const enviados = casosDaUbs(servico, JULIANA).filter((caso) => caso.estado !== 'RASCUNHO')

    expect(enviados).toHaveLength(14)
    for (const caso of enviados) {
      expect(caso.protocolo).toMatch(/^MAT-\d{4}-\d{4}$/)
      const aberta = servico.caso.abrirSolicitacao(sessao, caso.casoId)
      if (!aberta.ok) throw new Error(aberta.erro.mensagem)
      expect(aberta.dados.etapas.filter((etapa) => !etapa.concluida)).toEqual([])
    }
  })
})
