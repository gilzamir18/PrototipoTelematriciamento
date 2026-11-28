import {
  CalendarDaysIcon,
  CircleCheckIcon,
  CircleMinusIcon,
  ClipboardListIcon,
  HospitalIcon,
  MessageSquareTextIcon,
  PaperclipIcon,
  UserIcon,
  UsersRoundIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Resultado } from '@/servico'
import type { AbaDaGestao, CasoDaEquipe } from '@/servico/analise/area'
import { formatarInstante } from '@/telas/solicitacao/formato'
import { PARTICIPACOES, RISCOS, rotuloDe } from '@/telas/solicitacao/rotulos'
import { AbasDaSolicitacao } from './AbasDaSolicitacao'
import { BlocoDeAcoes } from './BlocoDeAcoes'
import { ClassificarSolicitacao } from './ClassificarSolicitacao'
import { GRAU_DO_RISCO } from './classificacao'
import { Selo } from './Selo'

interface Props {
  casoId: string
  abaAtual: AbaDaGestao
  /** Abrir ou classificar mudou o Caso: a lista e os contadores precisam reler o serviço. */
  aoAlterar: () => void
  mudarAba: (mudancas: { aba: AbaDaGestao }) => void
}

/**
 * O Caso aberto pela Equipe (pág. 18; US 75–82). Abrir é uma operação do serviço: na primeira vez,
 * o Caso ENVIADO passa a EM_ANALISE (US 76), e a lista ao lado muda de aba junto com ele.
 */
export function PainelDoCaso({ casoId, abaAtual, aoAlterar, mudarAba }: Props) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [resultado, setResultado] = useState<Resultado<CasoDaEquipe> | null>(null)
  const [aviso, setAviso] = useState('')
  const titulo = useRef<HTMLHeadingElement>(null)

  // Abrir o Caso é uma operação do serviço (a primeira abertura muda o estado): uma vez por Caso.
  const abriu = useRef(false)
  useEffect(() => {
    if (abriu.current) return
    abriu.current = true
    const aberto = servico.analise.abrirCaso(sessao, casoId)
    // oxlint-disable-next-line react/set-state-in-effect -- o resultado vem do serviço, um sistema externo à tela
    setResultado(aberto)
    if (!aberto.ok) return
    if (aberto.dados.passouParaAnalise) {
      // oxlint-disable-next-line react/set-state-in-effect -- idem: o aviso anuncia a transição feita pelo serviço
      setAviso(`Caso aberto pela Equipe: agora está ${aberto.dados.rotuloDoEstado}.`)
    }
    if (aberto.dados.aba !== abaAtual) mudarAba({ aba: aberto.dados.aba })
    aoAlterar()
  }, [servico, sessao, casoId, abaAtual, mudarAba, aoAlterar])

  useEffect(() => {
    if (resultado?.ok) titulo.current?.focus()
  }, [resultado?.ok])

  if (!resultado) return <Skeleton className="h-96 rounded-2xl" />
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const caso = resultado.dados
  const { identificacao, avaliacao, participacao } = caso.solicitacao
  const risco = identificacao.classificacaoDeRisco

  const atualizar = (novo: CasoDaEquipe) => {
    setResultado({ ok: true, dados: novo })
    aoAlterar()
  }

  /** Depois de uma ação do bloco "Ações": relê o Caso, e a lista vai para a aba em que ele está agora. */
  const reler = () => {
    const relido = servico.analise.abrirCaso(sessao, casoId)
    setResultado(relido)
    if (relido.ok && relido.dados.aba !== abaAtual) mudarAba({ aba: relido.dados.aba })
    aoAlterar()
  }

  return (
    <section aria-labelledby="titulo-caso" className="min-w-0 overflow-hidden rounded-2xl border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-primary px-4 py-3 text-primary-foreground sm:px-6">
        <h2 id="titulo-caso" ref={titulo} tabIndex={-1} className="flex items-center gap-2 text-xl font-bold outline-none">
          <ClipboardListIcon aria-hidden="true" className="size-6 shrink-0" />
          Solicitação de apoio matricial
        </h2>
        <p className="font-semibold">Protocolo: {caso.protocolo}</p>
      </header>

      <p
        role="status"
        className={aviso ? 'mx-4 mt-4 rounded-lg bg-success-soft px-3 py-2 text-sm text-success-soft-foreground sm:mx-6' : 'sr-only'}
      >
        {aviso}
      </p>

      <dl className="grid gap-4 border-b p-4 sm:grid-cols-2 sm:px-6 2xl:grid-cols-4">
        <Dado icone={<HospitalIcon aria-hidden="true" className="size-6" />} rotulo="UBS de origem">
          {caso.ubs}
          {caso.esf && <span className="block text-sm text-muted-foreground">{caso.esf}</span>}
        </Dado>
        <Dado icone={<UserIcon aria-hidden="true" className="size-6" />} rotulo="Usuário(a)">
          {caso.usuarioSus}
        </Dado>
        <Dado icone={<CalendarDaysIcon aria-hidden="true" className="size-6" />} rotulo="Data do envio">
          {formatarInstante(caso.enviadoEm)}
        </Dado>
        <Dado rotulo="Risco informado pela UBS">
          {risco ? <Selo grau={GRAU_DO_RISCO[risco]}>Risco: {rotuloDe(RISCOS, risco)}</Selo> : 'Não informado'}
        </Dado>
      </dl>

      <p className="px-4 pt-3 text-sm text-muted-foreground sm:px-6">
        Situação: <strong className="text-foreground">{caso.rotuloDoEstado}</strong>
        {caso.abertoPelaEquipe &&
          ` · aberto pela Equipe em ${formatarInstante(caso.abertoPelaEquipe.em)} por ${caso.abertoPelaEquipe.por}`}
      </p>

      <div className="grid gap-4 p-4 sm:px-6 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <AbasDaSolicitacao caso={caso} />

        <aside aria-label="Síntese, participação e Anexos" className="space-y-3">
          <Cartao icone={<MessageSquareTextIcon aria-hidden="true" className="size-5" />} titulo="Síntese da equipe da UBS">
            <p className="whitespace-pre-line">{avaliacao.sintese || 'Não preenchida.'}</p>
          </Cartao>
          <Cartao icone={<UsersRoundIcon aria-hidden="true" className="size-5" />} titulo="Participação no matriciamento" destaque>
            <ul className="space-y-1">
              <Participacao rotulo="Participação do usuário(a)" valor={participacao.participacaoDaPessoa} />
              <Participacao rotulo="Participação da família/responsável" valor={participacao.participacaoDaFamilia} />
            </ul>
          </Cartao>
          <Cartao icone={<PaperclipIcon aria-hidden="true" className="size-5" />} titulo="Anexos">
            <AnexosDoCaso />
          </Cartao>
        </aside>
      </div>

      <div className="grid gap-4 border-t p-4 sm:px-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ClassificarSolicitacao caso={caso} aoClassificar={atualizar} />
        <BlocoDeAcoes caso={caso} aoConcluir={reler} />
      </div>
    </section>
  )
}

function Dado({ icone, rotulo, children }: { icone?: ReactNode; rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-2 text-sm font-semibold">
        {icone && <span className="shrink-0 text-primary">{icone}</span>}
        {rotulo}
      </dt>
      <dd className={icone ? 'pl-8 break-words' : 'break-words'}>{children}</dd>
    </div>
  )
}

function Cartao({ icone, titulo, destaque, children }: { icone: ReactNode; titulo: string; destaque?: boolean; children: ReactNode }) {
  return (
    <section className={destaque ? 'space-y-2 rounded-xl bg-accent p-3 text-accent-foreground' : 'space-y-2 rounded-xl border p-3'}>
      <h3 className="flex items-center gap-2 font-semibold">
        <span className="shrink-0 text-primary">{icone}</span>
        {titulo}
      </h3>
      <div className="text-sm">{children}</div>
    </section>
  )
}

function Participacao({ rotulo, valor }: { rotulo: string; valor: CasoDaEquipe['solicitacao']['participacao']['participacaoDaPessoa'] }) {
  const Icone = valor === 'SIM' ? CircleCheckIcon : CircleMinusIcon
  return (
    <li className="flex items-center gap-2">
      <Icone aria-hidden="true" className="size-4 shrink-0" />
      <span>
        {rotulo}: <strong>{rotuloDe(PARTICIPACOES, valor)}</strong>
      </span>
    </li>
  )
}

/** Os Anexos da Solicitação chegam com a área `anexo` (ticket #10), que traz a `ListaDeAnexos`. */
function AnexosDoCaso() {
  return <p className="text-muted-foreground">Os Anexos da Solicitação aparecem aqui.</p>
}
