import {
  CalendarDaysIcon,
  CircleCheckIcon,
  ClockIcon,
  FilterIcon,
  HospitalIcon,
  InboxIcon,
  UsersIcon,
  UsersRoundIcon,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { cn } from '@/lib/utils'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { AbaDaGestao, CasoNaGestao, ClassificacaoDaEquipe, FiltroDaGestao } from '@/servico/analise/area'
import { formatarInstante } from '@/telas/solicitacao/formato'
import { GRAUS_DA_EQUIPE } from './classificacao'
import { Selo } from './Selo'
import { PainelDoCaso } from './PainelDoCaso'

const ICONE_DA_ABA: Record<AbaDaGestao, LucideIcon> = {
  RECEBIDAS: InboxIcon,
  EM_ANALISE: ClockIcon,
  EM_AGENDAMENTO: CalendarDaysIcon,
  EM_ACOMPANHAMENTO: UsersRoundIcon,
  CONCLUIDAS: CircleCheckIcon,
}

const ABAS: readonly AbaDaGestao[] = ['RECEBIDAS', 'EM_ANALISE', 'EM_AGENDAMENTO', 'EM_ACOMPANHAMENTO', 'CONCLUIDAS']

/** Aba, busca e classificação ficam no endereço, para sobreviverem à abertura de um Caso. */
function useFiltro() {
  const [parametros, setParametros] = useSearchParams()
  const aba = parametros.get('aba')
  const classificacao = parametros.get('classificacao')
  const filtro: Required<Pick<FiltroDaGestao, 'aba'>> & FiltroDaGestao = {
    aba: ABAS.includes(aba as AbaDaGestao) ? (aba as AbaDaGestao) : 'RECEBIDAS',
    busca: parametros.get('busca') ?? '',
    classificacao: GRAUS_DA_EQUIPE.some((g) => g.valor === classificacao) ? (classificacao as ClassificacaoDaEquipe) : undefined,
  }
  const mudar = useCallback(
    (mudancas: Record<string, string | undefined>) =>
      setParametros(
        (atuais) => {
          const novos = new URLSearchParams(atuais)
          for (const [chave, valor] of Object.entries(mudancas)) {
            if (valor) novos.set(chave, valor)
            else novos.delete(chave)
          }
          return novos
        },
        { replace: true },
      ),
    [setParametros],
  )
  return { filtro, consulta: parametros.toString(), mudar }
}

/**
 * "Gestão do matriciamento – <CAPS>" (pág. 18; US 72–78): abas com contadores, a lista da aba com
 * filtro e, ao lado, o Caso aberto (`/equipe/casos/:casoId`). É a tela inicial da Equipe.
 */
export function TelaGestaoDoMatriciamento() {
  const { casoId } = useParams()
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const { filtro, consulta, mudar } = useFiltro()
  // Abrir ou classificar um Caso muda a lista e os contadores: a versão faz a tela reler o serviço.
  const [, setVersao] = useState(0)
  const recarregar = useCallback(() => setVersao((versao) => versao + 1), [])

  const minha = servico.equipe.minhaEquipe(sessao)
  if (!minha.ok) return <ErroDoServico erro={minha.erro} />
  const { caps } = minha.dados
  const titulo = (
    <h1 id="titulo-gestao" className="flex items-center gap-3 text-2xl font-bold text-primary sm:text-3xl">
      <UsersIcon aria-hidden="true" className="size-8 shrink-0" />
      Gestão do matriciamento – {caps.nome}
    </h1>
  )
  if (!minha.dados.equipe) {
    return (
      <section aria-labelledby="titulo-gestao" className="space-y-3 rounded-2xl bg-conteudo-topo p-6 sm:p-8">
        {titulo}
        <p>Este CAPS ainda não tem Equipe de matriciamento, e nenhuma Solicitação chega a ele.</p>
        <Button asChild variant="outline">
          <Link to="/equipe-de-matriciamento">Ir para Equipe de matriciamento</Link>
        </Button>
      </section>
    )
  }

  const gestao = servico.analise.gestaoDoMatriciamento(sessao, filtro)
  if (!gestao.ok) return <ErroDoServico erro={gestao.erro} />
  const { abas, casos } = gestao.dados
  const abaAtual = abas.find((aba) => aba.aba === filtro.aba) ?? abas[0]
  const filtrando = !!filtro.busca || !!filtro.classificacao

  return (
    <div className="space-y-4">
      <header className="rounded-2xl bg-conteudo-topo p-4 sm:p-6">{titulo}</header>

      <nav aria-label="Abas da Gestão do matriciamento">
        <ul className="flex flex-wrap gap-2">
          {abas.map(({ aba, rotulo, total }) => {
            const Icone = ICONE_DA_ABA[aba]
            const atual = aba === filtro.aba
            const parametros = new URLSearchParams(consulta)
            parametros.set('aba', aba)
            return (
              <li key={aba}>
                <Link
                  to={{ pathname: '/equipe', search: parametros.toString() }}
                  aria-current={atual ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2 rounded-xl border px-3 py-2 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    atual ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted',
                  )}
                >
                  <Icone aria-hidden="true" className="size-5 shrink-0" />
                  {rotulo}
                  <span
                    className={cn(
                      'min-w-6 rounded-full px-1.5 text-center text-sm font-semibold',
                      atual ? 'bg-primary-foreground text-primary' : 'bg-muted text-foreground',
                    )}
                  >
                    {total}
                    <span className="sr-only"> {total === 1 ? 'Caso' : 'Casos'}</span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(15rem,18rem)_minmax(0,1fr)]">
        <section aria-labelledby="titulo-lista" className="space-y-3 rounded-2xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="titulo-lista" className="text-lg font-bold">
              {abaAtual.rotulo} ({filtrando ? `${casos.length} de ${abaAtual.total}` : abaAtual.total})
            </h2>
          </div>
          <Filtro filtro={filtro} mudar={mudar} />
          {casos.length === 0 ? (
            <p className="rounded-xl bg-muted p-3 text-sm">
              {filtrando ? 'Nenhum Caso encontrado com este filtro.' : 'Nenhum Caso nesta aba.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {casos.map((caso) => (
                <ItemDaLista key={caso.casoId} caso={caso} selecionado={caso.casoId === casoId} consulta={consulta} />
              ))}
            </ul>
          )}
        </section>

        {casoId ? (
          <PainelDoCaso key={casoId} casoId={casoId} abaAtual={filtro.aba} aoAlterar={recarregar} mudarAba={mudar} />
        ) : (
          <p className="rounded-2xl border border-dashed bg-card p-6 text-muted-foreground">
            Escolha um Caso na lista para ver a Solicitação.
          </p>
        )}
      </div>
    </div>
  )
}

function Filtro({ filtro, mudar }: { filtro: FiltroDaGestao; mudar: (mudancas: Record<string, string | undefined>) => void }) {
  const [aberto, setAberto] = useState(!!filtro.busca || !!filtro.classificacao)
  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={aberto}
        aria-controls="filtro-da-lista"
        onClick={() => setAberto(!aberto)}
      >
        <FilterIcon aria-hidden="true" />
        Filtrar
      </Button>
      <div id="filtro-da-lista" hidden={!aberto} className="space-y-3 rounded-xl bg-muted p-3">
        <div className="space-y-1">
          <Label htmlFor="filtro-busca">UBS, iniciais ou protocolo</Label>
          <Input
            id="filtro-busca"
            type="search"
            value={filtro.busca ?? ''}
            onChange={(evento) => mudar({ busca: evento.target.value })}
            className="bg-background"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="filtro-classificacao">Classificação</Label>
          <NativeSelect
            id="filtro-classificacao"
            value={filtro.classificacao ?? ''}
            onChange={(evento) => mudar({ classificacao: evento.target.value })}
            className="w-full bg-background"
          >
            <NativeSelectOption value="">Todas</NativeSelectOption>
            {GRAUS_DA_EQUIPE.map((grau) => (
              <NativeSelectOption key={grau.valor} value={grau.valor}>
                {grau.rotulo}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
    </div>
  )
}

function ItemDaLista({ caso, selecionado, consulta }: { caso: CasoNaGestao; selecionado: boolean; consulta: string }) {
  return (
    <li>
      <Link
        to={{ pathname: `/equipe/casos/${caso.casoId}`, search: consulta }}
        aria-current={selecionado ? 'true' : undefined}
        className={cn(
          'flex gap-3 rounded-xl border p-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
          selecionado && 'border-primary bg-accent text-accent-foreground hover:bg-accent',
        )}
      >
        <HospitalIcon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
            <span className="font-semibold">{caso.ubs}</span>
            {caso.classificacao && <Selo grau={caso.classificacao.grau}>{caso.classificacao.rotulo}</Selo>}
          </span>
          <span className="block text-sm">Usuário(a): {caso.usuarioSus}</span>
          <span className="flex flex-wrap justify-between gap-x-2 text-sm text-muted-foreground">
            <span>{caso.protocolo}</span>
            <span>Enviada em {formatarInstante(caso.enviadoEm)}</span>
          </span>
          {caso.estado !== 'ENVIADO' && caso.estado !== 'EM_ANALISE' && (
            <span className="block text-sm font-medium">{caso.rotuloDoEstado}</span>
          )}
        </span>
      </Link>
    </li>
  )
}
