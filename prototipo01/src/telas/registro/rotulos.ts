/** Rótulos das opções do Registro do encontro, como nos mockups (págs. 24–28). Nenhuma regra de negócio aqui. */
import type {
  FormaDeParticipacao,
  NovoMatriciamento,
  ResponsavelPeloEncaminhamento,
  SimOuNao,
  TipoDeAcaoFormativa,
} from '@/servico/registro/area'

export const TIPOS_DE_ACAO: { valor: TipoDeAcaoFormativa; rotulo: string }[] = [
  { valor: 'ORIENTACAO_TECNICA', rotulo: 'Orientação técnica' },
  { valor: 'DISCUSSAO_DE_CASO_FORMATIVA', rotulo: 'Discussão de caso com foco formativo' },
  { valor: 'MINIOFICINA_OU_RODA_DE_CONVERSA', rotulo: 'Minioficina / roda de conversa' },
  { valor: 'ESTUDO_DE_PROTOCOLO', rotulo: 'Estudo de protocolo / linha-guia' },
  { valor: 'OUTRO', rotulo: 'Outro' },
]

export const RESPONSAVEIS: { valor: ResponsavelPeloEncaminhamento; rotulo: string }[] = [
  { valor: 'APS', rotulo: 'APS (UBS)' },
  { valor: 'CAPS', rotulo: 'CAPS' },
  { valor: 'COMPARTILHADA', rotulo: 'Compartilhada (APS + CAPS)' },
]

export const FORMAS: { valor: FormaDeParticipacao; rotulo: string }[] = [
  { valor: 'SINCRONA', rotulo: 'Participação síncrona (na sala)' },
  { valor: 'PARCIAL', rotulo: 'Participação parcial (entrada/saída)' },
  { valor: 'NAO_SE_APLICA', rotulo: 'Não se aplica (ex.: discussão somente entre equipes)' },
]

export const SIM_OU_NAO: { valor: SimOuNao; rotulo: string }[] = [
  { valor: 'SIM', rotulo: 'Sim' },
  { valor: 'NAO', rotulo: 'Não' },
]

export const CONSTRUIR_PTS: { valor: SimOuNao; rotulo: string }[] = [
  { valor: 'SIM', rotulo: 'Sim, vamos construir o PTS.' },
  { valor: 'NAO', rotulo: 'Não, não é necessário no momento.' },
]

export const NOVO_MATRICIAMENTO: { valor: NovoMatriciamento; rotulo: string }[] = [
  { valor: 'SIM', rotulo: 'Sim' },
  { valor: 'NAO', rotulo: 'Não' },
  { valor: 'A_DEFINIR', rotulo: 'A definir (conforme evolução do caso)' },
]

export function rotuloDe<V extends string>(opcoes: { valor: V; rotulo: string }[], valor: V | null): string {
  return opcoes.find((opcao) => opcao.valor === valor)?.rotulo ?? '—'
}

/** "2 MB", "512 KB". */
export function tamanhoDoArquivo(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
  return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('pt-BR')} KB`
}
