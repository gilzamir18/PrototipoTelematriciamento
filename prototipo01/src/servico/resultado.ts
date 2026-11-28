/** Toda operação do serviço devolve sucesso com os dados ou erro com código estável e mensagem em pt-BR. */
export type Resultado<T> =
  | { ok: true; dados: T }
  | { ok: false; erro: { codigo: string; mensagem: string } }

export function sucesso<T>(dados: T): Resultado<T> {
  return { ok: true, dados }
}

export function falha<T = never>(codigo: string, mensagem: string): Resultado<T> {
  return { ok: false, erro: { codigo, mensagem } }
}
