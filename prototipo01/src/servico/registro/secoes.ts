/**
 * Regras das seis seções do Registro do encontro (spec #1, "Registro do encontro"; US 112–121):
 * - `errosDoRegistro`: valores que nem o rascunho aceita (texto acima do limite, data inválida,
 *   prazo anterior à data da Reunião, opção fora da lista, material inválido);
 * - `pendenciasDoRegistro`: o que falta para encerrar o Caso (as seções obrigatórias);
 * - `situacaoDasSecoes`: por seção, se está concluída e o que falta, para a navegação marcar as
 *   concluídas.
 *
 * As chaves dos campos são `<seção>.<campo>` (ex.: `discussao.sintese`,
 * `encaminhamentos.itens.0.prazo`), e as mensagens começam pelo título da seção.
 */
import type { Contexto } from '../nucleo/contexto'
import { dataParaExibir, ehDataValida } from '../nucleo/datas'
import {
  registros,
  type FormaDeParticipacao,
  type MaterialSugerido,
  type NovoMatriciamento,
  type ResponsavelPeloEncaminhamento,
  type SecaoDoRegistro,
  type SecoesDoRegistro,
  type TipoDeAcaoFormativa,
} from './repositorio'

export const CODIGOS_DO_REGISTRO = {
  /** "Encerrar Caso" com seção obrigatória do Registro faltando; ver `erro.campos` (US 121). */
  REGISTRO_INCOMPLETO: 'REGISTRO_INCOMPLETO',
  /** Editar o Registro fora da discussão: antes de o Caso ser aberto ou depois de encerrado (US 129). */
  REGISTRO_SO_PARA_LEITURA: 'REGISTRO_SO_PARA_LEITURA',
} as const

/** Limites de caracteres dos campos (spec #1 e págs. 24–28). */
export const LIMITES_DO_REGISTRO = {
  sintese: 1000,
  consensos: 500,
  acoes: 1000,
  outroTipo: 200,
  acaoDoEncaminhamento: 500,
  outroNaValidacao: 200,
  contribuicoes: 1000,
  observacoes: 500,
  proximosPassos: 1000,
  link: 500,
} as const

/** Materiais sugeridos: PDF, DOC, PPT ou vídeo de até 10 MB, ou link (pág. 25). */
export const MATERIAIS_ACEITOS = {
  extensoes: ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'mp4', 'webm', 'mov'],
  tamanhoMaximo: 10 * 1024 * 1024,
  quantidadeMaxima: 10,
} as const

export const TIPOS_DE_ACAO_FORMATIVA: readonly TipoDeAcaoFormativa[] = [
  'ORIENTACAO_TECNICA',
  'DISCUSSAO_DE_CASO_FORMATIVA',
  'MINIOFICINA_OU_RODA_DE_CONVERSA',
  'ESTUDO_DE_PROTOCOLO',
  'OUTRO',
]
export const RESPONSAVEIS: readonly ResponsavelPeloEncaminhamento[] = ['APS', 'CAPS', 'COMPARTILHADA']
export const FORMAS_DE_PARTICIPACAO: readonly FormaDeParticipacao[] = ['SINCRONA', 'PARCIAL', 'NAO_SE_APLICA']
export const NOVO_MATRICIAMENTO: readonly NovoMatriciamento[] = ['SIM', 'NAO', 'A_DEFINIR']
const SIM_OU_NAO = ['SIM', 'NAO']

/** As seções na ordem da tela, com o título e se são obrigatórias para encerrar o Caso. */
export const SECOES: readonly { secao: SecaoDoRegistro; titulo: string; obrigatoria: boolean }[] = [
  { secao: 'discussao', titulo: 'Discussão assistencial', obrigatoria: true },
  { secao: 'apoio', titulo: 'Apoio técnico-pedagógico / Educação Permanente', obrigatoria: false },
  { secao: 'encaminhamentos', titulo: 'Encaminhamentos (compartilhados)', obrigatoria: true },
  { secao: 'participacao', titulo: 'Participação do usuário', obrigatoria: true },
  { secao: 'proximosPassos', titulo: 'Próximos passos', obrigatoria: false },
  { secao: 'encerramento', titulo: 'Encerramento do encontro', obrigatoria: true },
]

const TITULO = Object.fromEntries(SECOES.map(({ secao, titulo }) => [secao, titulo])) as Record<SecaoDoRegistro, string>

/** O Registro de um Caso que ainda não foi preenchido. */
export function registroVazio(): SecoesDoRegistro {
  return {
    discussao: { sintese: '', consensos: '' },
    apoio: { acoes: '', tiposDeAcao: [], outroTipo: '', materiais: [] },
    encaminhamentos: { itens: [], compartilhadoComUsuario: null, validacao: { usuario: false, familia: false, outro: null } },
    participacao: { participou: null, formas: [], contribuicoes: '', pactuacao: null, observacoes: '' },
    proximosPassos: { texto: '' },
    encerramento: { construirPts: null, novoMatriciamento: null },
  }
}

const milhar = (numero: number) => numero.toLocaleString('pt-BR')
const vazio = (texto: string | null | undefined) => !texto?.trim()

type Campos = Record<string, string>

function limite(campos: Campos, chave: string, texto: string, maximo: number, rotulo: string) {
  if (texto.length > maximo) campos[chave] = `${rotulo} pode ter até ${milhar(maximo)} caracteres.`
}

function escolha(campos: Campos, chave: string, valor: string | null, valores: readonly string[], rotulo: string) {
  if (valor !== null && !valores.includes(valor)) campos[chave] = `Escolha uma das opções de ${rotulo}.`
}

const extensaoDe = (nome: string) => (nome.includes('.') ? nome.split('.').pop()!.toLowerCase() : '')

function erroDoMaterial(material: MaterialSugerido): string | null {
  if (material.tipo === 'LINK') {
    const url = material.url.trim()
    if (url.length > LIMITES_DO_REGISTRO.link) return `O link pode ter até ${milhar(LIMITES_DO_REGISTRO.link)} caracteres.`
    return /^https?:\/\/[^\s/.]+\.[^\s]+$/i.test(url) ? null : `"${url}" não é um link válido. Use um endereço que comece com https://.`
  }
  if (!(MATERIAIS_ACEITOS.extensoes as readonly string[]).includes(extensaoDe(material.nome))) {
    return `O arquivo "${material.nome}" não está num formato aceito. Anexe PDF, DOC, PPT ou vídeo.`
  }
  if (!(material.tamanho > 0)) return `O arquivo "${material.nome}" está vazio. Escolha outro arquivo.`
  if (material.tamanho > MATERIAIS_ACEITOS.tamanhoMaximo) return `O arquivo "${material.nome}" passa do limite de 10 MB.`
  return null
}

/**
 * Valores que nem o rascunho aceita, nas seções enviadas. O prazo de cada Encaminhamento não pode
 * ser anterior à `dataDaReuniao` (`AAAA-MM-DD`).
 */
export function errosDoRegistro(secoes: Partial<SecoesDoRegistro>, dataDaReuniao: string): Campos {
  const campos: Campos = {}
  const { discussao, apoio, encaminhamentos, participacao, proximosPassos, encerramento } = secoes
  if (discussao) {
    limite(campos, 'discussao.sintese', discussao.sintese, LIMITES_DO_REGISTRO.sintese, `${TITULO.discussao}: a síntese`)
    limite(campos, 'discussao.consensos', discussao.consensos, LIMITES_DO_REGISTRO.consensos, `${TITULO.discussao}: os consensos`)
  }
  if (apoio) {
    limite(campos, 'apoio.acoes', apoio.acoes, LIMITES_DO_REGISTRO.acoes, `${TITULO.apoio}: as ações`)
    if (!apoio.tiposDeAcao.every((tipo) => TIPOS_DE_ACAO_FORMATIVA.includes(tipo))) {
      campos['apoio.tiposDeAcao'] = `${TITULO.apoio}: escolha entre as opções de tipo de ação.`
    }
    limite(campos, 'apoio.outroTipo', apoio.outroTipo, LIMITES_DO_REGISTRO.outroTipo, `${TITULO.apoio}: "Outro"`)
    if (apoio.materiais.length > MATERIAIS_ACEITOS.quantidadeMaxima) {
      campos['apoio.materiais'] = `${TITULO.apoio}: sugira até ${MATERIAIS_ACEITOS.quantidadeMaxima} materiais.`
    }
    apoio.materiais.forEach((material, posicao) => {
      const erro = erroDoMaterial(material)
      if (erro) campos[`apoio.materiais.${posicao}`] = `${TITULO.apoio}: ${erro}`
    })
  }
  if (encaminhamentos) {
    encaminhamentos.itens.forEach((item, posicao) => {
      const chave = `encaminhamentos.itens.${posicao}`
      const nome = `${TITULO.encaminhamentos}: o Encaminhamento ${posicao + 1}`
      escolha(campos, `${chave}.responsavel`, item.responsavel, RESPONSAVEIS, `responsável do Encaminhamento ${posicao + 1}`)
      limite(campos, `${chave}.acao`, item.acao, LIMITES_DO_REGISTRO.acaoDoEncaminhamento, `${nome}`)
      if (item.prazo !== null && !ehDataValida(item.prazo)) campos[`${chave}.prazo`] = `${nome} precisa de um prazo com data válida.`
      else if (item.prazo !== null && item.prazo < dataDaReuniao) {
        campos[`${chave}.prazo`] = `${nome} não pode ter prazo anterior à data da Reunião (${dataParaExibir(dataDaReuniao)}).`
      }
    })
    escolha(campos, 'encaminhamentos.compartilhadoComUsuario', encaminhamentos.compartilhadoComUsuario, SIM_OU_NAO, 'compartilhamento')
    const { outro } = encaminhamentos.validacao
    if (outro !== null) {
      limite(campos, 'encaminhamentos.validacao.outro', outro, LIMITES_DO_REGISTRO.outroNaValidacao, `${TITULO.encaminhamentos}: "Outro"`)
    }
  }
  if (participacao) {
    escolha(campos, 'participacao.participou', participacao.participou, SIM_OU_NAO, 'participação')
    if (!participacao.formas.every((forma) => FORMAS_DE_PARTICIPACAO.includes(forma))) {
      campos['participacao.formas'] = `${TITULO.participacao}: escolha entre as opções de forma de participação.`
    }
    limite(campos, 'participacao.contribuicoes', participacao.contribuicoes, LIMITES_DO_REGISTRO.contribuicoes, `${TITULO.participacao}: as contribuições`)
    escolha(campos, 'participacao.pactuacao', participacao.pactuacao, SIM_OU_NAO, 'pactuação de condutas')
    limite(campos, 'participacao.observacoes', participacao.observacoes, LIMITES_DO_REGISTRO.observacoes, `${TITULO.participacao}: as observações`)
  }
  if (proximosPassos) {
    limite(campos, 'proximosPassos.texto', proximosPassos.texto, LIMITES_DO_REGISTRO.proximosPassos, TITULO.proximosPassos)
  }
  if (encerramento) {
    escolha(campos, 'encerramento.construirPts', encerramento.construirPts, SIM_OU_NAO, 'construção do PTS')
    escolha(campos, 'encerramento.novoMatriciamento', encerramento.novoMatriciamento, NOVO_MATRICIAMENTO, 'novo matriciamento')
  }
  return campos
}

/** O que falta em cada seção para encerrar o Caso (US 113, 115–117, 119, 121). */
function pendenciasDaSecao(secao: SecaoDoRegistro, secoes: SecoesDoRegistro): Campos {
  const campos: Campos = {}
  const titulo = TITULO[secao]
  const falta = (chave: string, mensagem: string) => (campos[`${secao}.${chave}`] = `${titulo}: ${mensagem}`)
  switch (secao) {
    case 'discussao': {
      const { sintese, consensos } = secoes.discussao
      if (vazio(sintese)) falta('sintese', 'preencha a síntese da situação discutida no encontro.')
      if (vazio(consensos)) falta('consensos', 'preencha os principais consensos e definições da equipe.')
      break
    }
    case 'apoio': {
      const { tiposDeAcao, outroTipo } = secoes.apoio
      if (tiposDeAcao.includes('OUTRO') && vazio(outroTipo)) falta('outroTipo', 'especifique o tipo de ação "Outro", ou desmarque-o.')
      break
    }
    case 'encaminhamentos': {
      const { itens, compartilhadoComUsuario, validacao } = secoes.encaminhamentos
      if (itens.length === 0) falta('itens', 'inclua pelo menos um Encaminhamento.')
      itens.forEach((item, posicao) => {
        const numero = posicao + 1
        if (!item.responsavel) falta(`itens.${posicao}.responsavel`, `escolha o responsável do Encaminhamento ${numero}.`)
        if (vazio(item.acao)) falta(`itens.${posicao}.acao`, `descreva a ação pactuada do Encaminhamento ${numero}.`)
        if (!item.prazo) falta(`itens.${posicao}.prazo`, `informe o prazo do Encaminhamento ${numero}.`)
      })
      if (!compartilhadoComUsuario) falta('compartilhadoComUsuario', 'diga se os Encaminhamentos foram compartilhados com o usuário.')
      if (compartilhadoComUsuario === 'SIM') {
        if (!validacao.usuario && !validacao.familia && validacao.outro === null) {
          falta('validacao', 'diga quem participou da validação.')
        } else if (validacao.outro !== null && vazio(validacao.outro)) {
          falta('validacao.outro', 'especifique quem é "Outro" na validação, ou desmarque-o.')
        }
      }
      break
    }
    case 'participacao': {
      const { participou, formas, contribuicoes, pactuacao } = secoes.participacao
      if (!participou) falta('participou', 'diga se o usuário participou do telematriciamento.')
      if (formas.length === 0) falta('formas', 'escolha a forma de participação.')
      if (vazio(contribuicoes)) falta('contribuicoes', 'registre as principais contribuições do usuário.')
      if (!pactuacao) falta('pactuacao', 'diga se houve pactuação de condutas com o usuário.')
      break
    }
    case 'proximosPassos':
      break
    case 'encerramento': {
      const { construirPts, novoMatriciamento } = secoes.encerramento
      if (!construirPts) falta('construirPts', 'diga se será construído um PTS para o Caso.')
      if (!novoMatriciamento) falta('novoMatriciamento', 'diga se haverá novo matriciamento.')
      break
    }
  }
  return campos
}

/** Tudo o que falta para encerrar o Caso, na ordem das seções. */
export function pendenciasDoRegistro(secoes: SecoesDoRegistro): Campos {
  return Object.assign({}, ...SECOES.map(({ secao }) => pendenciasDaSecao(secao, secoes)))
}

/** `true` se a seção tem algo preenchido. */
function preenchida(secao: SecaoDoRegistro, secoes: SecoesDoRegistro): boolean {
  const valores: unknown[] = Object.values(secoes[secao]).flatMap((valor) =>
    valor !== null && typeof valor === 'object' && !Array.isArray(valor) ? Object.values(valor) : [valor],
  )
  return valores.some((valor) => (Array.isArray(valor) ? valor.length > 0 : typeof valor === 'string' ? !vazio(valor) : !!valor))
}

export interface SituacaoDaSecao {
  secao: SecaoDoRegistro
  titulo: string
  obrigatoria: boolean
  /** Preenchida e sem nada faltando: a navegação mostra o ✓ (US 112). */
  concluida: boolean
  pendencias: Campos
}

export function situacaoDasSecoes(secoes: SecoesDoRegistro): SituacaoDaSecao[] {
  return SECOES.map(({ secao, titulo, obrigatoria }) => {
    const pendencias = pendenciasDaSecao(secao, secoes)
    return { secao, titulo, obrigatoria, concluida: preenchida(secao, secoes) && Object.keys(pendencias).length === 0, pendencias }
  })
}

/** O Registro gravado do Caso, ou o vazio se ninguém o salvou ainda. */
export function secoesDoCaso(ctx: Contexto, casoId: string): SecoesDoRegistro {
  const registro = registros.obter(ctx, casoId)
  if (!registro) return registroVazio()
  const { discussao, apoio, encaminhamentos, participacao, proximosPassos, encerramento } = registro
  return { discussao, apoio, encaminhamentos, participacao, proximosPassos, encerramento }
}

/** O que falta no Registro do Caso para encerrá-lo na Reunião. */
export function pendenciasParaEncerrar(ctx: Contexto, casoId: string): Campos {
  return pendenciasDoRegistro(secoesDoCaso(ctx, casoId))
}
