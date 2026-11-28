import { diasAtras } from '../nucleo/contexto'
import { definirDadosDemo } from '../nucleo/dados-demo'
import { equipesDeSaudeDaFamilia, regioes, unidades, type TipoDeCaps } from './repositorio'

/**
 * Duas Regiões completas (US 144): cada uma com 2 UBS (2 eSF cada) e CAPS Geral, AD e i.
 * Nomes fictícios. Os IDs são legíveis e estáveis, para outras áreas e testes os citarem.
 */
const REGIOES: {
  id: string
  nome: string
  sufixo: string
  ubs: { id: string; nome: string; esf: { id: string; nome: string }[] }[]
}[] = [
  {
    id: 'regiao-norte',
    nome: 'Região Norte',
    sufixo: 'Norte',
    ubs: [
      {
        id: 'ubs-santa-esperanca',
        nome: 'UBS Santa Esperança',
        esf: [
          { id: 'esf-ipe', nome: 'eSF Ipê' },
          { id: 'esf-jacaranda', nome: 'eSF Jacarandá' },
        ],
      },
      {
        id: 'ubs-centro',
        nome: 'UBS Centro',
        esf: [
          { id: 'esf-aroeira', nome: 'eSF Aroeira' },
          { id: 'esf-buriti', nome: 'eSF Buriti' },
        ],
      },
    ],
  },
  {
    id: 'regiao-sul',
    nome: 'Região Sul',
    sufixo: 'Sul',
    ubs: [
      {
        id: 'ubs-terrenos-novos',
        nome: 'UBS Terrenos Novos',
        esf: [
          { id: 'esf-cajueiro', nome: 'eSF Cajueiro' },
          { id: 'esf-mangueira', nome: 'eSF Mangueira' },
        ],
      },
      {
        id: 'ubs-sinha-saboia',
        nome: 'UBS Sinhá Saboia',
        esf: [
          { id: 'esf-pequi', nome: 'eSF Pequi' },
          { id: 'esf-babacu', nome: 'eSF Babaçu' },
        ],
      },
    ],
  },
]

const CAPS: { tipo: TipoDeCaps; prefixoId: string; prefixoNome: string }[] = [
  { tipo: 'GERAL', prefixoId: 'caps-geral', prefixoNome: 'CAPS Geral' },
  { tipo: 'AD', prefixoId: 'caps-ad', prefixoNome: 'CAPS AD' },
  { tipo: 'I', prefixoId: 'caps-i', prefixoNome: 'CAPS i' },
]

/**
 * CAPS a mais na Região Norte, ainda sem Equipe de matriciamento: o Profissional de Referência dele
 * cria a Equipe na demonstração (US 25).
 */
export const CAPS_SEM_EQUIPE = { id: 'caps-i-vila-nova', nome: 'CAPS i Vila Nova', tipoCaps: 'I', regiaoId: 'regiao-norte' } as const

/** IDs dos CAPS: `caps-geral-norte`, `caps-ad-norte`, `caps-i-norte`, `caps-geral-sul`, … */
export function idDoCaps(tipo: TipoDeCaps, regiaoId: string): string {
  const caps = CAPS.find((c) => c.tipo === tipo)!
  return `${caps.prefixoId}-${regiaoId.replace('regiao-', '')}`
}

/**
 * Região inativada há 30 dias pela Administradora, com a sua única UBS também inativada: mostra que
 * os cadastros são inativados, nunca excluídos (RN13). Não entra no panorama nem nas escolhas de Região.
 */
const REGIAO_INATIVADA = { id: 'regiao-oeste', nome: 'Região Oeste' }
const UBS_INATIVADA = { id: 'ubs-vila-antiga', nome: 'UBS Vila Antiga' }

export const dadosDemo = definirDadosDemo({
  ordem: 10,
  versao: 3,
  carregar(ctx) {
    for (const regiao of REGIOES) {
      regioes.gravar(ctx, { id: regiao.id, nome: regiao.nome, ativa: true })
      for (const ubs of regiao.ubs) {
        unidades.gravar(ctx, { id: ubs.id, nome: ubs.nome, tipo: 'UBS', regiaoId: regiao.id, ativa: true })
        for (const esf of ubs.esf) equipesDeSaudeDaFamilia.gravar(ctx, { ...esf, ubsId: ubs.id })
      }
      for (const caps of CAPS) {
        unidades.gravar(ctx, {
          id: idDoCaps(caps.tipo, regiao.id),
          nome: `${caps.prefixoNome} ${regiao.sufixo}`,
          tipo: 'CAPS',
          tipoCaps: caps.tipo,
          regiaoId: regiao.id,
          ativa: true,
        })
      }
    }
    const inativacao = { ativa: false, alteradaEm: diasAtras(ctx, 30), alteradaPor: 'conta-marta-ribeiro' }
    regioes.gravar(ctx, { ...REGIAO_INATIVADA, ...inativacao })
    unidades.gravar(ctx, { ...UBS_INATIVADA, tipo: 'UBS', regiaoId: REGIAO_INATIVADA.id, ...inativacao })
    unidades.gravar(ctx, { ...CAPS_SEM_EQUIPE, tipo: 'CAPS', ativa: true })
  },
})
