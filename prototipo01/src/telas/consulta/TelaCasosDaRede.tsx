import { FolderSearchIcon, XIcon } from 'lucide-react'
import { useCallback, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { EstadoDoCaso } from '@/servico/caso/maquina-de-estados'
import type { CasoNaConsulta, FiltroDaConsulta, OpcoesDaConsulta } from '@/servico/consulta/area'
import { EtiquetaDoEstado } from '@/telas/caso/EtiquetaDoEstado'
import { formatarData } from '@/telas/solicitacao/formato'

/** Os filtros ficam no endereço, para sobreviverem à abertura de um Caso e ao "Voltar". */
function useFiltro() {
  const [parametros, setParametros] = useSearchParams()
  const filtro: FiltroDaConsulta = {
    regiaoId: parametros.get('regiao') || undefined,
    ubsId: parametros.get('ubs') || undefined,
    equipeId: parametros.get('equipe') || undefined,
    estado: (parametros.get('estado') as EstadoDoCaso | null) || undefined,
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
 * "Casos" do Coordenador da RAPS (US 23, 24): os Casos de todas as Regiões, com filtros por Região,
 * UBS, Equipe de matriciamento e estado. Cada Caso abre só para leitura.
 */
export function TelaCasosDaRede() {
  const { sessao } = useSessaoAutenticada()
  const { filtro, consulta, mudar } = useFiltro()
  const resultado = useServico().consulta.casos(sessao, filtro)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const { opcoes, casos } = resultado.dados
  const filtrando = Object.values(filtro).some(Boolean)

  return (
    <div className="space-y-4">
      <header className="space-y-2 rounded-2xl bg-conteudo-topo p-4 sm:p-6">
        <h1 className="flex items-center gap-3 text-2xl font-bold text-primary sm:text-3xl">
          <FolderSearchIcon aria-hidden="true" className="size-8 shrink-0" />
          Casos da rede
        </h1>
        <p className="text-muted-foreground">
          Casos e Solicitações de todas as Regiões, só para consulta. Abra um Caso para ler a Solicitação.
        </p>
      </header>

      <Filtros filtro={filtro} opcoes={opcoes} mudar={mudar} filtrando={filtrando} />

      <section aria-labelledby="titulo-lista" className="space-y-3">
        <h2 id="titulo-lista" className="text-xl font-bold" aria-live="polite">
          {casos.length} {casos.length === 1 ? 'Caso' : 'Casos'}
          {filtrando ? ' com este filtro' : ''}
        </h2>
        {casos.length === 0 ? (
          <p className="rounded-xl border bg-card p-4">Nenhum Caso encontrado com este filtro.</p>
        ) : (
          <TabelaDaRede casos={casos} consulta={consulta} />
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
  filtro: FiltroDaConsulta
  opcoes: OpcoesDaConsulta
  mudar: (mudancas: Record<string, string | undefined>) => void
  filtrando: boolean
}) {
  const daRegiao = <T extends { regiaoId: string }>(itens: T[]) =>
    filtro.regiaoId ? itens.filter((item) => item.regiaoId === filtro.regiaoId) : itens
  const ubs = daRegiao(opcoes.ubs)
  const equipes = daRegiao(opcoes.equipes)

  function mudarRegiao(regiaoId: string) {
    const fora = <T extends { id: string; regiaoId: string }>(itens: T[], id?: string) =>
      !!regiaoId && !!id && itens.find((item) => item.id === id)?.regiaoId !== regiaoId
    mudar({
      regiao: regiaoId,
      ubs: fora(opcoes.ubs, filtro.ubsId) ? undefined : filtro.ubsId,
      equipe: fora(opcoes.equipes, filtro.equipeId) ? undefined : filtro.equipeId,
    })
  }

  return (
    <section aria-labelledby="titulo-filtros" className="space-y-3 rounded-2xl border bg-card p-4">
      <h2 id="titulo-filtros" className="text-lg font-bold">
        Filtrar Casos
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Campo id="filtro-regiao" rotulo="Região">
          <NativeSelect
            id="filtro-regiao"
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
        <Campo id="filtro-ubs" rotulo="UBS">
          <NativeSelect
            id="filtro-ubs"
            value={filtro.ubsId ?? ''}
            onChange={(evento) => mudar({ ubs: evento.target.value })}
            className="w-full"
          >
            <NativeSelectOption value="">Todas</NativeSelectOption>
            {ubs.map((unidade) => (
              <NativeSelectOption key={unidade.id} value={unidade.id}>
                {unidade.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
        <Campo id="filtro-equipe" rotulo="Equipe de matriciamento">
          <NativeSelect
            id="filtro-equipe"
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
        <Campo id="filtro-estado" rotulo="Estado">
          <NativeSelect
            id="filtro-estado"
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
          onClick={() => mudar({ regiao: undefined, ubs: undefined, equipe: undefined, estado: undefined })}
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

function TabelaDaRede({ casos, consulta }: { casos: CasoNaConsulta[]; consulta: string }) {
  return (
    // Rola na horizontal só a tabela, nunca a página (360 px); com foco, rola pelo teclado.
    <div role="region" aria-label="Tabela dos Casos da rede" tabIndex={0} className="relative overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[56rem] text-left text-sm">
        <thead className="bg-muted">
          <tr>
            {['Protocolo', 'Data', 'Região', 'UBS', 'Serviço matriciador', 'Usuário(a)', 'Estado'].map((coluna) => (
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
          {casos.map((caso) => (
            <tr key={caso.casoId} className="align-top">
              <td className="px-3 py-2 whitespace-nowrap">{caso.protocolo ?? 'Rascunho'}</td>
              <td className="px-3 py-2 whitespace-nowrap">{formatarData(caso.dataDaSolicitacao)}</td>
              <td className="px-3 py-2 whitespace-nowrap">{caso.regiao}</td>
              <td className="px-3 py-2">{caso.ubs}</td>
              <td className="px-3 py-2">{caso.equipe ?? '—'}</td>
              <td className="px-3 py-2 whitespace-nowrap">{caso.usuarioSus}</td>
              <td className="px-3 py-2">
                <EtiquetaDoEstado estado={caso.estado} motivoDaConclusao={caso.motivoDaConclusao} rotulo={caso.rotuloDoEstado} />
              </td>
              <td className="px-3 py-2 whitespace-nowrap">
                <Link
                  to={{ pathname: `/coordenacao/casos/${caso.casoId}`, search: consulta }}
                  className="font-medium text-primary underline underline-offset-4 hover:no-underline"
                >
                  Abrir
                  <span className="sr-only"> o Caso {caso.protocolo ?? `em rascunho de ${caso.usuarioSus}`}</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
