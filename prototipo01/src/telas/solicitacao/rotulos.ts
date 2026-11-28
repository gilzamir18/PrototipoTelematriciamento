/** Rótulos de tela das opções da Solicitação, como nos mockups (págs. 11–16). Nenhuma regra aqui. */
import type { NecessidadeDeApoio, OpcoesDaSolicitacao, Participacao } from '@/servico/caso/area'

export const RISCOS = [
  { valor: 'BAIXO', rotulo: 'Baixo' },
  { valor: 'MEDIO', rotulo: 'Médio' },
  { valor: 'ALTO', rotulo: 'Alto' },
] as const

export const NATUREZAS = [
  {
    valor: 'TECNICO_PEDAGOGICO',
    rotulo: 'Apoio técnico-pedagógico',
    detalhe: '(discussão, orientação, qualificação da equipe)',
  },
  {
    valor: 'ASSISTENCIAL',
    rotulo: 'Apoio assistencial',
    detalhe: '(discussão do caso, definição e compartilhamento de condutas)',
  },
] as const

/** "Principais necessidades de apoio da equipe", na ordem da pág. 15 (de cima para baixo, coluna a coluna). */
export const NECESSIDADES: readonly { valor: NecessidadeDeApoio; rotulo: string }[] = [
  { valor: 'DISCUSSAO_CLINICA', rotulo: 'Discussão clínica do caso' },
  { valor: 'CONSTRUCAO_DO_PTS', rotulo: 'Construção/revisão do Projeto Terapêutico Singular (PTS)' },
  { valor: 'PLANO_DE_CUIDADO', rotulo: 'Definição e compartilhamento do plano de cuidado' },
  { valor: 'ORGANIZACAO_DO_TRABALHO', rotulo: 'Apoio à organização do processo de trabalho' },
  { valor: 'ORIENTACOES_TECNICO_PEDAGOGICAS', rotulo: 'Orientações técnico-pedagógicas (qualificação da equipe)' },
  { valor: 'MANEJO_DE_CRISE', rotulo: 'Manejo de situações de crise' },
  { valor: 'ARTICULACAO_COM_A_RAPS', rotulo: 'Articulação com a RAPS e outros serviços' },
  { valor: 'OUTRA', rotulo: 'Outra (especifique)' },
]

export const PARTICIPACOES: readonly { valor: Participacao; rotulo: string }[] = [
  { valor: 'SIM', rotulo: 'Sim' },
  { valor: 'NAO', rotulo: 'Não' },
  { valor: 'PARCIALMENTE', rotulo: 'Parcialmente' },
]

export function rotuloDe<V extends string>(opcoes: readonly { valor: V; rotulo: string }[], valor: V | null): string {
  return opcoes.find((opcao) => opcao.valor === valor)?.rotulo ?? '—'
}

/** O que cada tipo de CAPS matricia, como no modal "Enviar solicitação" (pág. 17). */
export const APOIO_DO_CAPS: Record<OpcoesDaSolicitacao['servicosMatriciadores'][number]['tipoCaps'], string> = {
  GERAL: 'Apoio matricial em saúde mental para casos de transtornos mentais em geral.',
  AD: 'Apoio matricial em saúde mental relacionado ao uso de álcool e outras drogas.',
  I: 'Apoio matricial em saúde mental para crianças e adolescentes.',
}
