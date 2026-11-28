import { CalendarIcon, ClipboardListIcon, HospitalIcon, TriangleAlertIcon, UserRoundIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CasoParaLeitura } from '@/servico/caso/area'
import { formatarData } from '@/telas/solicitacao/formato'
import { RISCOS, rotuloDe } from '@/telas/solicitacao/rotulos'

export const COR_DO_RISCO = {
  ALTO: 'bg-risco-alto text-risco-alto-foreground',
  MEDIO: 'bg-risco-medio text-risco-medio-foreground',
  BAIXO: 'bg-risco-baixo text-risco-baixo-foreground',
} as const

/**
 * Faixa de identificação do Caso (pág. 18): UBS de origem, Usuário(a) por iniciais e idade, data da
 * Solicitação e Classificação de risco da UBS. Serve à tela do Caso da UBS e à da Equipe.
 */
export function CabecalhoDoCaso({ caso }: { caso: CasoParaLeitura }) {
  const usuario = caso.usuarioSus ? `${caso.usuarioSus.iniciais} (${caso.usuarioSus.idade} anos)` : '—'
  return (
    <dl className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
      <Item icone={<HospitalIcon />} rotulo="UBS de origem" valor={caso.ubs.nome} />
      <Item icone={<UserRoundIcon />} rotulo="Usuário(a)" valor={usuario} />
      <Item icone={<CalendarIcon />} rotulo="Data da solicitação" valor={formatarData(caso.dataDaSolicitacao)} />
      <Item
        icone={<TriangleAlertIcon />}
        rotulo="Risco"
        valor={
          caso.classificacaoDeRisco ? (
            <span
              className={`inline-block rounded-full px-3 py-0.5 font-semibold ${COR_DO_RISCO[caso.classificacaoDeRisco]}`}
            >
              {rotuloDe(RISCOS, caso.classificacaoDeRisco)}
            </span>
          ) : (
            '—'
          )
        }
      />
    </dl>
  )
}

/**
 * Título da faixa roxa/azul da pág. 18, com o protocolo. É o `h1` da tela do Caso da UBS e um `h2`
 * na Gestão do matriciamento, onde o Caso abre ao lado da lista.
 */
export function TituloDoCaso({ caso, id, nivel: Titulo = 'h1' }: { caso: CasoParaLeitura; id: string; nivel?: 'h1' | 'h2' }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary px-4 py-3 text-primary-foreground">
      <Titulo id={id} className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
        <ClipboardListIcon aria-hidden="true" className="size-7 shrink-0" />
        Solicitação de apoio matricial
      </Titulo>
      <p className="font-semibold">Protocolo: {caso.protocolo ?? 'ainda não enviado'}</p>
    </div>
  )
}

function Item({ icone, rotulo, valor }: { icone: ReactNode; rotulo: string; valor: ReactNode }) {
  return (
    <div className="relative min-w-0 pl-8">
      <dt className="text-sm font-semibold">
        <span aria-hidden="true" className="absolute top-0.5 left-0 text-primary [&_svg]:size-6">
          {icone}
        </span>
        {rotulo}
      </dt>
      <dd className="break-words">{valor}</dd>
    </div>
  )
}
