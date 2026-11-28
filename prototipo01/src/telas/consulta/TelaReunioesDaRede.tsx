import { CalendarDaysIcon, XIcon } from 'lucide-react'
import { useCallback, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { FiltroDeReunioes, OpcoesDeReunioes, ReuniaoNaConsulta } from '@/servico/consulta/area'
import type { EstadoDaReuniao } from '@/servico/reuniao/maquina-de-estados'
import { ROTULO_DA_MODALIDADE } from '@/telas/reuniao/formato'
import { formatarData } from '@/telas/solicitacao/formato'

const COR_DO_ESTADO: Record<EstadoDaReuniao, string> = {
  AGENDADA: 'bg-info-soft text-info-soft-foreground',
  EM_ANDAMENTO: 'bg-warning-soft text-warning-soft-foreground',
  REALIZADA: 'bg-success-soft text-success-soft-foreground',
  CANCELADA: 'bg-muted text-foreground',
}

function useFiltro() {
  const [parametros, setParametros] = useSearchParams()
  const filtro: FiltroDeReunioes = {
    regiaoId: parametros.get('regiao') || undefined,
    equipeId: parametros.get('equipe') || undefined,
    estado: (parametros.get('estado') as EstadoDaReuniao | null) || undefined,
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
 * "Reuniões e Atas" do Coordenador da RAPS (US 23): todas as Reuniões de matriciamento da rede,
 * com filtros por Região, Equipe de matriciamento e estado, só para consulta.
 */
export function TelaReunioesDaRede() {
  const { sessao } = useSessaoAutenticada()
  const { filtro, consulta, mudar } = useFiltro()
  const resultado = useServico().consulta.reunioes(sessao, filtro)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const { opcoes, reunioes } = resultado.dados
  const filtrando = Object.values(filtro).some(Boolean)

  return (
    <div className="space-y-4">
      <header className="space-y-2 rounded-2xl bg-conteudo-topo p-4 sm:p-6">
        <h1 className="flex items-center gap-3 text-2xl font-bold text-primary sm:text-3xl">
          <CalendarDaysIcon aria-hidden="true" className="size-8 shrink-0" />
          Reuniões e Atas da rede
        </h1>
        <p className="text-muted-foreground">
          Reuniões de matriciamento e Atas de todas as Regiões, só para consulta. Abra uma Reunião para ver a pauta e a Ata.
        </p>
      </header>

      <Filtros filtro={filtro} opcoes={opcoes} mudar={mudar} filtrando={filtrando} />

      <section aria-labelledby="titulo-lista-reunioes" className="space-y-3">
        <h2 id="titulo-lista-reunioes" className="text-xl font-bold" aria-live="polite">
          {reunioes.length} {reunioes.length === 1 ? 'Reunião' : 'Reuniões'}
          {filtrando ? ' com este filtro' : ''}
        </h2>
        {reunioes.length === 0 ? (
          <p className="rounded-xl border bg-card p-4">Nenhuma Reunião encontrada com este filtro.</p>
        ) : (
          <TabelaDeReunioes reunioes={reunioes} consulta={consulta} />
        )}
      </section>
    </div>
  )
}

function Filtros({
  filtro,
  opcoes,
  mudar,
  filtrando,
}: {
  filtro: FiltroDeReunioes
  opcoes: OpcoesDeReunioes
  mudar: (mudancas: Record<string, string | undefined>) => void
  filtrando: boolean
}) {
  const equipes = filtro.regiaoId ? opcoes.equipes.filter((item) => item.regiaoId === filtro.regiaoId) : opcoes.equipes

  function mudarRegiao(regiaoId: string) {
    const fora = !!regiaoId && !!filtro.equipeId && opcoes.equipes.find((item) => item.id === filtro.equipeId)?.regiaoId !== regiaoId
    mudar({ regiao: regiaoId, equipe: fora ? undefined : filtro.equipeId })
  }

  return (
    <section aria-labelledby="titulo-filtros-reunioes" className="space-y-3 rounded-2xl border bg-card p-4">
      <h2 id="titulo-filtros-reunioes" className="text-lg font-bold">
        Filtrar Reuniões
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Campo id="filtro-reuniao-regiao" rotulo="Região">
          <NativeSelect
            id="filtro-reuniao-regiao"
            value={filtro.regiaoId ?? ''}
            onChange={(evento) => mudarRegiao(evento.target.value)}
            className="w-full"
          >
            <NativeSelectOption value="">Todas</NativeSelectOption>
            {opcoes.regioes.map((regiao) => (
              <NativeSelectOption key={regiao.id} value={regiao.id}>
                {regiao.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
        <Campo id="filtro-reuniao-equipe" rotulo="Equipe de matriciamento">
          <NativeSelect
            id="filtro-reuniao-equipe"
            value={filtro.equipeId ?? ''}
            onChange={(evento) => mudar({ equipe: evento.target.value })}
            className="w-full"
          >
            <NativeSelectOption value="">Todas</NativeSelectOption>
            {equipes.map((equipe) => (
              <NativeSelectOption key={equipe.id} value={equipe.id}>
                {equipe.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
        <Campo id="filtro-reuniao-estado" rotulo="Estado">
          <NativeSelect
            id="filtro-reuniao-estado"
            value={filtro.estado ?? ''}
            onChange={(evento) => mudar({ estado: evento.target.value })}
            className="w-full"
          >
            <NativeSelectOption value="">Todos</NativeSelectOption>
            {opcoes.estados.map((estado) => (
              <NativeSelectOption key={estado.valor} value={estado.valor}>
                {estado.rotulo}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
      </div>
      {filtrando && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => mudar({ regiao: undefined, equipe: undefined, estado: undefined })}
        >
          <XIcon aria-hidden="true" />
          Limpar filtros
        </Button>
      )}
    </section>
  )
}

function Campo({ id, rotulo, children }: { id: string; rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
    </div>
  )
}

function TabelaDeReunioes({ reunioes, consulta }: { reunioes: ReuniaoNaConsulta[]; consulta: string }) {
  return (
    <div role="region" aria-label="Tabela das Reuniões da rede" tabIndex={0} className="relative overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[56rem] text-left text-sm">
        <thead className="bg-muted">
          <tr>
            {['Data', 'Horário', 'Região', 'Equipe de matriciamento', 'Modalidade', 'Casos', 'Estado', 'Ata'].map((coluna) => (
              <th key={coluna} scope="col" className="px-3 py-2 font-semibold">
                {coluna}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 font-semibold">
              <span className="sr-only">Abrir</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {reunioes.map((reuniao) => (
            <tr key={reuniao.reuniaoId} className="align-top">
              <td className="px-3 py-2 whitespace-nowrap">{formatarData(reuniao.data)}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                {reuniao.inicio}
                {reuniao.fimPrevisto && ` às ${reuniao.fimPrevisto}`}
              </td>
              <td className="px-3 py-2 whitespace-nowrap">{reuniao.regiao}</td>
              <td className="px-3 py-2">{reuniao.equipe}</td>
              <td className="px-3 py-2 whitespace-nowrap">{ROTULO_DA_MODALIDADE[reuniao.modalidade]}</td>
              <td className="px-3 py-2 whitespace-nowrap">{reuniao.totalDeCasos}</td>
              <td className="px-3 py-2">
                <Badge className={`h-auto text-sm whitespace-normal ${COR_DO_ESTADO[reuniao.estado]}`}>{reuniao.rotuloDoEstado}</Badge>
              </td>
              <td className="px-3 py-2 whitespace-nowrap">{reuniao.temAta ? 'Disponível' : 'Ainda não iniciada'}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                <Link
                  to={{ pathname: `/coordenacao/reunioes/${reuniao.reuniaoId}`, search: consulta }}
                  className="font-medium text-primary underline underline-offset-4 hover:no-underline"
                >
                  Abrir
                  <span className="sr-only">
                    {' '}
                    a Reunião de {formatarData(reuniao.data)} ({reuniao.equipe})
                  </span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
