/**
 * Pedido de informações (spec #1, US 67 e 79; máquina de estados: EM_ANALISE → AGUARDANDO_INFORMACOES
 * → EM_ANALISE). A Equipe pergunta pela área `analise` e a UBS responde pela área `caso`; as duas
 * chamam `aplicar` para a transição e usam estas funções para o texto, que é obrigatório.
 */
import { contas } from '../contas/repositorio'
import { agora, type Contexto } from '../nucleo/contexto'
import { CODIGOS, falha, sucesso, type Resultado } from '../resultado'
import type { Caso, PedidoDeInformacoes } from './repositorio'

/** Limite da pergunta e da resposta (as telas não desenham o diálogo; mesmo limite das sínteses do Registro). */
export const LIMITE_DO_PEDIDO = 1000

/** Um pedido como as telas o mostram: com o nome de quem perguntou e de quem respondeu. */
export interface PedidoDeInformacoesParaLeitura {
  pergunta: string
  perguntadoPor: string
  perguntadoEm: string
  resposta: { texto: string; por: string; em: string } | null
}

const nomeDaConta = (ctx: Contexto, id: string) => contas.obter(ctx, id)?.nome ?? 'Conta removida'

export function pedidosParaLeitura(ctx: Contexto, caso: Caso): PedidoDeInformacoesParaLeitura[] {
  return (caso.pedidosDeInformacoes ?? []).map((pedido) => ({
    pergunta: pedido.pergunta,
    perguntadoPor: nomeDaConta(ctx, pedido.perguntadoPor),
    perguntadoEm: pedido.perguntadoEm,
    resposta: pedido.resposta
      ? { texto: pedido.resposta.texto, por: nomeDaConta(ctx, pedido.resposta.contaId), em: pedido.resposta.em }
      : null,
  }))
}

function textoValido(texto: unknown, campo: 'pergunta' | 'resposta', rotulo: string): Resultado<string> {
  const limpo = typeof texto === 'string' ? texto.trim() : ''
  if (!limpo) return falha(CODIGOS.CAMPOS_INVALIDOS, `Escreva a ${rotulo}.`, { [campo]: `Escreva a ${rotulo}.` })
  if (limpo.length > LIMITE_DO_PEDIDO) {
    const mensagem = `A ${rotulo} pode ter até ${LIMITE_DO_PEDIDO.toLocaleString('pt-BR')} caracteres.`
    return falha(CODIGOS.CAMPOS_INVALIDOS, mensagem, { [campo]: mensagem })
  }
  return sucesso(limpo)
}

/** Junta a pergunta ao Caso que `aplicar` devolveu (já em AGUARDANDO_INFORMACOES). */
export function perguntar(ctx: Contexto, caso: Caso, pergunta: unknown, contaId: string): Resultado<Caso> {
  const texto = textoValido(pergunta, 'pergunta', 'pergunta à UBS')
  if (!texto.ok) return texto
  const pedido: PedidoDeInformacoes = { pergunta: texto.dados, perguntadoPor: contaId, perguntadoEm: agora(ctx), resposta: null }
  return sucesso({ ...caso, pedidosDeInformacoes: [...(caso.pedidosDeInformacoes ?? []), pedido] })
}

/** Junta a resposta ao pedido em aberto do Caso que `aplicar` devolveu (já de volta a EM_ANALISE). */
export function responder(ctx: Contexto, caso: Caso, resposta: unknown, contaId: string): Resultado<Caso> {
  const texto = textoValido(resposta, 'resposta', 'resposta à Equipe')
  if (!texto.ok) return texto
  const pedidos = caso.pedidosDeInformacoes ?? []
  const emAberto = pedidos.findLastIndex((pedido) => pedido.resposta === null)
  if (emAberto < 0) return falha(CODIGOS.NAO_ENCONTRADO, 'Não há pedido de informações à espera de resposta.')
  return sucesso({
    ...caso,
    pedidosDeInformacoes: pedidos.map((pedido, i) =>
      i === emAberto ? { ...pedido, resposta: { texto: texto.dados, contaId, em: agora(ctx) } } : pedido,
    ),
  })
}
