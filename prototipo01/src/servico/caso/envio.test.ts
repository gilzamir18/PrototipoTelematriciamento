import { describe, expect, it } from 'vitest'
import { criarServicoDeTeste, entrarComo } from '@/servico/nucleo/servico-de-teste'

const JULIANA = 'juliana.souza@exemplo.org' // UBS Santa Esperança, eSF Ipê (Região Norte)

/** Rascunho de demonstração com as etapas 1 a 5 completas e a 6 sem a confirmação. */
const MARIA = 'caso-rascunho-maria'

type Servico = ReturnType<typeof criarServicoDeTeste>

function confirmar(servico: Servico, casoId = MARIA, email = JULIANA) {
  const salvo = servico.caso.salvarEtapa(entrarComo(servico, email), {
    casoId,
    etapa: 'participacao',
    dados: { confirmacao: true },
  })
  if (!salvo.ok) throw new Error(salvo.erro.mensagem)
}

describe('Envio da Solicitação', () => {
  it('Solicitação completa e confirmada: o Caso passa de RASCUNHO a ENVIADO e recebe protocolo', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    confirmar(servico)

    const enviado = servico.caso.enviarSolicitacao(sessao, { casoId: MARIA, equipeId: 'equipe-caps-ad-norte' })

    expect(enviado).toEqual({
      ok: true,
      dados: {
        casoId: MARIA,
        protocolo: 'MAT-2026-0158',
        equipe: { id: 'equipe-caps-ad-norte', nome: 'CAPS AD Norte' },
      },
    })
    expect(servico.caso.abrirSolicitacao(sessao, MARIA)).toMatchObject({
      ok: true,
      dados: { estado: 'ENVIADO', rotuloDoEstado: 'Enviada', protocolo: 'MAT-2026-0158' },
    })
  })
})

describe('Envio recusado', () => {
  it('sem a confirmação da etapa 6: recusa com a lista do que falta, e o Caso continua RASCUNHO sem protocolo', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    const enviado = servico.caso.enviarSolicitacao(sessao, { casoId: MARIA, equipeId: 'equipe-caps-ad-norte' })

    expect(enviado).toEqual({
      ok: false,
      erro: {
        codigo: 'SOLICITACAO_INCOMPLETA',
        mensagem: 'A Solicitação não foi enviada. Para enviar, complete:',
        campos: {
          '6.confirmacao':
            'Etapa 6 (Participação e envio): Confirme que as informações são verdadeiras e autorize o compartilhamento.',
        },
      },
    })
    expect(servico.caso.abrirSolicitacao(sessao, MARIA)).toMatchObject({
      dados: { estado: 'RASCUNHO', protocolo: null },
    })
  })

  it('com obrigatórios faltando em várias etapas: lista todos, etapa por etapa, na ordem do assistente', () => {
    const servico = criarServicoDeTeste()

    const enviado = servico.caso.enviarSolicitacao(entrarComo(servico, JULIANA), {
      casoId: 'caso-rascunho-antonio',
      equipeId: 'equipe-caps-geral-norte',
    })

    expect(enviado.ok).toBe(false)
    if (enviado.ok) return
    expect(enviado.erro.codigo).toBe('SOLICITACAO_INCOMPLETA')
    expect(Object.keys(enviado.erro.campos ?? {})).toEqual([
      '1.naturezaDoApoio',
      '2.pessoa',
      '2.familia',
      '2.ambiente',
      '2.problemaNasPalavrasDaPessoa',
      '2.problemaNaVisaoFamiliar',
      '2.problemaNaOpiniaoDaEsf',
      '3.inicioDoProblema',
      '3.fatorDesencadeante',
      '3.manifestacoesSintomaticas',
      '3.evolucao',
      '3.intervencoesRealizadas',
      '3.compartilhamento',
      '4.configuracaoFamiliar',
      '4.redeDeApoio',
      '4.condicoesDoTerritorio',
      '5.visaoDaEsf',
      '5.necessidadesDeApoio',
      '5.objetivos',
      '5.sintese',
      '6.participacaoDaPessoa',
      '6.participacaoDaFamilia',
      '6.confirmacao',
    ])
    expect(enviado.erro.campos?.['1.naturezaDoApoio']).toBe(
      'Etapa 1 (Identificação e solicitação): Marque pelo menos uma Natureza do apoio solicitado.',
    )
  })

  it('Equipe que não é uma Equipe de matriciamento ativa da Região: recusa e pede outra', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    confirmar(servico)

    for (const equipeId of ['equipe-caps-ad-sul', 'equipe-inexistente', '']) {
      expect(servico.caso.enviarSolicitacao(sessao, { casoId: MARIA, equipeId })).toEqual({
        ok: false,
        erro: {
          codigo: 'CAMPOS_INVALIDOS',
          mensagem: 'Escolha a Equipe de matriciamento que receberá a Solicitação.',
          campos: { equipeId: 'Escolha uma Equipe de matriciamento ativa da sua Região.' },
        },
      })
    }
    expect(servico.caso.abrirSolicitacao(sessao, MARIA)).toMatchObject({ dados: { estado: 'RASCUNHO' } })
  })

  it('Região sem Equipe de matriciamento ativa: o "Serviço matriciador" fica vazio e o Envio é recusado com aviso', () => {
    const servico = criarServicoDeTeste()
    const administradora = entrarComo(servico, 'marta.ribeiro@exemplo.org')
    for (const caps of ['caps-geral-sul', 'caps-ad-sul', 'caps-i-sul']) {
      expect(servico.organizacao.inativarUnidadeDeSaude(administradora, caps).ok).toBe(true)
    }
    const camila = entrarComo(servico, 'camila.teixeira@exemplo.org') // UBS Terrenos Novos, Região Sul
    const rascunho = servico.caso.salvarIdentificacao(camila, { identificacao: {} })
    if (!rascunho.ok) throw new Error(rascunho.erro.mensagem)

    expect(servico.caso.opcoesDaSolicitacao(camila)).toMatchObject({ dados: { servicosMatriciadores: [] } })
    expect(
      servico.caso.enviarSolicitacao(camila, { casoId: rascunho.dados.casoId, equipeId: 'equipe-caps-geral-sul' }),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'SEM_EQUIPE_ATIVA',
        mensagem:
          'A sua Região não tem Equipe de matriciamento ativa, e a Solicitação não pode ser enviada agora. Ela continua salva como rascunho; procure o Coordenador da RAPS.',
      },
    })
  })

  it('Profissional da UBS de outra UBS não envia; Matriciador e Profissional de Referência também não', () => {
    const servico = criarServicoDeTeste()
    confirmar(servico)
    const entrada = { casoId: MARIA, equipeId: 'equipe-caps-ad-norte' }

    expect(servico.caso.enviarSolicitacao(entrarComo(servico, 'luana.prado@exemplo.org'), entrada)).toMatchObject({
      ok: false,
      erro: { codigo: 'SEM_PERMISSAO' },
    })
    for (const email of ['ana.lima@exemplo.org', 'carlos.gomes@exemplo.org']) {
      expect(servico.caso.enviarSolicitacao(entrarComo(servico, email), entrada)).toMatchObject({
        ok: false,
        erro: { codigo: 'SEM_PERMISSAO' },
      })
    }
  })
})

describe('Equipe escolhida no modal', () => {
  it('trocar a Equipe no Envio também altera o "Serviço matriciador" da etapa 1 (US 60)', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    confirmar(servico) // a etapa 1 de Maria aponta o CAPS AD Norte

    const enviado = servico.caso.enviarSolicitacao(sessao, { casoId: MARIA, equipeId: 'equipe-caps-geral-norte' })

    expect(enviado).toMatchObject({ ok: true, dados: { equipe: { id: 'equipe-caps-geral-norte', nome: 'CAPS Geral Norte' } } })
    expect(servico.caso.abrirSolicitacao(sessao, MARIA)).toMatchObject({
      dados: { identificacao: { equipeId: 'equipe-caps-geral-norte' } },
    })
  })
})

describe('protocolo', () => {
  it('cada Envio recebe o sequencial seguinte do ano', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    confirmar(servico)
    expect(servico.caso.enviarSolicitacao(sessao, { casoId: MARIA, equipeId: 'equipe-caps-ad-norte' })).toMatchObject({
      dados: { protocolo: 'MAT-2026-0158' },
    })
    const outro = completarDoZero(servico)

    expect(servico.caso.enviarSolicitacao(sessao, { casoId: outro, equipeId: 'equipe-caps-i-norte' })).toMatchObject({
      dados: { protocolo: 'MAT-2026-0159' },
    })
  })

  it('o sequencial recomeça no primeiro Envio de um ano novo', () => {
    // Os Envios de demonstração ficam em 31/12/2026 e 29/12/2026.
    const servico = criarServicoDeTeste({ agora: new Date('2027-01-01T10:00:00-03:00') })
    const sessao = entrarComo(servico, JULIANA)
    confirmar(servico)

    expect(servico.caso.enviarSolicitacao(sessao, { casoId: MARIA, equipeId: 'equipe-caps-ad-norte' })).toMatchObject({
      dados: { protocolo: 'MAT-2027-0001' },
    })
  })
})

describe('Solicitação depois do Envio', () => {
  it('fica só para leitura: nenhuma etapa é salva, nem a identificação, nem um segundo Envio', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)
    confirmar(servico)
    servico.caso.enviarSolicitacao(sessao, { casoId: MARIA, equipeId: 'equipe-caps-ad-norte' })
    const antes = servico.caso.abrirSolicitacao(sessao, MARIA)
    const recusa = {
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA', mensagem: 'Esta Solicitação já foi enviada e agora é só para leitura.' },
    }

    expect(
      servico.caso.salvarEtapa(sessao, { casoId: MARIA, etapa: 'contextualizacao', dados: { pessoa: 'Outro texto.' } }),
    ).toEqual(recusa)
    expect(servico.caso.salvarIdentificacao(sessao, { casoId: MARIA, identificacao: { motivo: 'Outro motivo.' } })).toEqual(
      recusa,
    )
    expect(servico.caso.enviarSolicitacao(sessao, { casoId: MARIA, equipeId: 'equipe-caps-geral-norte' })).toMatchObject({
      ok: false,
      erro: { codigo: 'TRANSICAO_INVALIDA' },
    })
    expect(servico.caso.abrirSolicitacao(sessao, MARIA)).toEqual(antes)
  })

  it('os Casos enviados de demonstração já são só para leitura', () => {
    const servico = criarServicoDeTeste()
    const sessao = entrarComo(servico, JULIANA)

    expect(servico.caso.abrirSolicitacao(sessao, 'caso-enviado-raimunda')).toMatchObject({
      dados: {
        estado: 'ENVIADO',
        protocolo: 'MAT-2026-0157',
        identificacao: { equipeId: 'equipe-caps-geral-norte' },
        etapas: [1, 2, 3, 4, 5, 6].map((numero) => ({ numero, concluida: true })),
      },
    })
    expect(
      servico.caso.salvarEtapa(sessao, { casoId: 'caso-enviado-joao', etapa: 'participacao', dados: { observacoes: '' } }),
    ).toMatchObject({ ok: false, erro: { codigo: 'TRANSICAO_INVALIDA' } })
  })
})

/** Rascunho novo de Juliana com as 6 etapas completas e confirmadas. */
function completarDoZero(servico: Servico): string {
  const sessao = entrarComo(servico, JULIANA)
  const aberta = servico.caso.abrirSolicitacao(sessao, MARIA)
  if (!aberta.ok) throw new Error(aberta.erro.mensagem)
  const { identificacao, contextualizacao, historia, familiaETerritorio, avaliacao, participacao } = aberta.dados
  const salvo = servico.caso.salvarIdentificacao(sessao, { identificacao })
  if (!salvo.ok) throw new Error(salvo.erro.mensagem)
  const casoId = salvo.dados.casoId
  const etapas = [
    { casoId, etapa: 'contextualizacao', dados: contextualizacao },
    { casoId, etapa: 'historia', dados: historia },
    { casoId, etapa: 'familiaETerritorio', dados: familiaETerritorio },
    { casoId, etapa: 'avaliacao', dados: avaliacao },
    { casoId, etapa: 'participacao', dados: { ...participacao, confirmacao: true } },
  ] as const
  for (const entrada of etapas) {
    const etapa = servico.caso.salvarEtapa(sessao, entrada)
    if (!etapa.ok) throw new Error(etapa.erro.mensagem)
  }
  return casoId
}
