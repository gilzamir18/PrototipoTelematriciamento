import { ArrowLeftIcon, ClockIcon, EyeIcon, MapPinIcon, MessagesSquareIcon, PlayIcon, SkipForwardIcon, UsersRoundIcon, VideoIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { AndamentoDaReuniao } from '@/servico/reuniao/andamento'
import type { AvisoDeConflito, CasoDaReuniao, ReuniaoParaLeitura } from '@/servico/reuniao/area'
import { MensagemDeErro } from '@/telas/organizacao/componentes'
import { RegistroDoEncontro } from '@/telas/registro/RegistroDoEncontro'
import { formatarHora } from '@/telas/solicitacao/formato'
import {
  AcoesDaReuniaoAgendada,
  AcoesDoCasoNaReuniaoAgendada,
  AvisosDeConflitoDaAlteracao,
  type AlteracaoConcluida,
} from './AcoesDeAlteracaoDaReuniao'
import { AtaDaReuniao } from './AtaDaReuniao'
import { DialogoMarcarNaoDiscutido } from './DialogoEncerrarReuniao'
import { dataComDiaDaSemana, minutos, ROTULO_DA_MODALIDADE } from './formato'

/** Cores da situação do Caso na pauta: sempre com o rótulo, nunca só a cor. */
const COR_DA_SITUACAO: Record<CasoDaReuniao['situacao'], string> = {
  AGUARDANDO: 'bg-muted text-foreground',
  EM_DISCUSSAO: 'bg-warning-soft text-warning-soft-foreground',
  ENCERRADO: 'bg-success-soft text-success-soft-foreground',
  NAO_DISCUTIDO: 'bg-info-soft text-info-soft-foreground',
}

/**
 * A Reunião conduzida pela Equipe (US 104–106, 112–122, 128): "Iniciar reunião" a partir do dia
 * agendado, a pauta com o horário previsto e a situação de cada Caso, "Abrir discussão" de um Caso
 * por vez e, abaixo, o Registro do encontro do Caso em discussão, com "Encerrar e registrar
 * encontro". Na Reunião presencial, é todo o andamento; na remota, a sala vem depois.
 */
export function TelaDaReuniao() {
  const { reuniaoId = '' } = useParams()
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [, setVersao] = useState(0)
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [casoNaoDiscutido, setCasoNaoDiscutido] = useState<CasoDaReuniao | null>(null)
  const [aviso, setAviso] = useState('')
  const [avisosDeConflito, setAvisosDeConflito] = useState<AvisoDeConflito[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const registro = useRef<HTMLDivElement>(null)
  const resultado = servico.reuniao.andamentoDaReuniao(sessao, reuniaoId)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const andamento = resultado.dados
  const { reuniao } = andamento
  const casoDoRegistro = andamento.casoEmDiscussao ?? selecionado

  function concluir(acao: () => { ok: true } | { ok: false; erro: { mensagem: string } }, mensagem: string, depois?: () => void) {
    const feito = acao()
    if (!feito.ok) {
      setErro(feito.erro.mensagem)
      return
    }
    setErro(null)
    setAvisosDeConflito([])
    setAviso(mensagem)
    setVersao((v) => v + 1)
    depois?.()
  }

  function aoAlterarReuniao(alteracao: AlteracaoConcluida) {
    setErro(null)
    setAviso(alteracao.mensagem)
    setAvisosDeConflito(alteracao.avisos ?? [])
    setVersao((v) => v + 1)
    if (alteracao.focar === 'reuniao') requestAnimationFrame(() => document.getElementById('titulo-reuniao')?.focus())
    if (alteracao.focar === 'pauta') requestAnimationFrame(() => document.getElementById('titulo-pauta')?.focus())
  }

  function focarRegistro() {
    requestAnimationFrame(() => registro.current?.querySelector<HTMLElement>('h2')?.focus())
  }

  return (
    <section aria-labelledby="titulo-reuniao" className="space-y-4">
      <Link to="/agenda" className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline">
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        Voltar para a Agenda
      </Link>

      <div className="space-y-3 rounded-2xl bg-conteudo-topo p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="titulo-reuniao" tabIndex={-1} className="flex items-center gap-2 text-2xl font-bold text-primary outline-none sm:text-3xl">
            <MessagesSquareIcon aria-hidden="true" className="size-8 shrink-0" />
            Reunião de matriciamento
          </h1>
          <div className="flex flex-wrap gap-2">
            <Badge
              className={`h-auto text-sm whitespace-normal ${
                reuniao.estado === 'CANCELADA' ? 'bg-muted text-foreground' : 'bg-success-soft text-success-soft-foreground'
              }`}
            >
              {reuniao.rotuloDoEstado}
            </Badge>
            <Badge variant="outline" className="h-auto bg-background text-sm whitespace-normal">
              {ROTULO_DA_MODALIDADE[reuniao.modalidade]}
            </Badge>
          </div>
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-semibold">Data</dt>
            <dd>{dataComDiaDaSemana(reuniao.data)}</dd>
          </div>
          <div>
            <dt className="font-semibold">Horário agendado</dt>
            <dd>
              {reuniao.inicio}
              {reuniao.fimPrevisto && ` às ${reuniao.fimPrevisto}`}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Início real</dt>
            <dd>{reuniao.inicioReal ? formatarHora(reuniao.inicioReal) : 'Ainda não iniciada'}</dd>
          </div>
          {reuniao.fimReal && (
            <div>
              <dt className="font-semibold">Fim real</dt>
              <dd>{formatarHora(reuniao.fimReal)}</dd>
            </div>
          )}
          <div>
            <dt className="font-semibold">
              <MapPinIcon aria-hidden="true" className="mr-1 inline size-4 text-primary" />
              Local
            </dt>
            <dd>{reuniao.local ?? 'Sala virtual da plataforma'}</dd>
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <dt className="font-semibold">
              <UsersRoundIcon aria-hidden="true" className="mr-1 inline size-4 text-primary" />
              Equipe de matriciamento ({reuniao.equipe.nome})
            </dt>
            <dd>
              {[reuniao.profissionalDeReferencia, ...reuniao.composicao]
                .filter((pessoa) => pessoa !== null)
                .map((pessoa) => `${pessoa.nome} (${pessoa.categoriaProfissional})`)
                .join(', ')}
            </dd>
          </div>
        </dl>
        {reuniao.estado === 'AGENDADA' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                size="lg"
                aria-disabled={!andamento.iniciar.disponivel || undefined}
                aria-describedby={!andamento.iniciar.disponivel ? 'explicacao-iniciar' : undefined}
                className="aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-input aria-disabled:bg-muted aria-disabled:text-muted-foreground"
                onClick={() =>
                  andamento.iniciar.disponivel &&
                  concluir(
                    () => servico.reuniao.iniciar(sessao, reuniao.reuniaoId),
                    reuniao.modalidade === 'REMOTO'
                      ? 'Reunião iniciada. Acesse a sala do telematriciamento ou abra a discussão do primeiro Caso na pauta.'
                      : 'Reunião iniciada. Abra a discussão do primeiro Caso na pauta.',
                  )
                }
              >
                <PlayIcon aria-hidden="true" />
                Iniciar reunião
              </Button>
              <AcoesDaReuniaoAgendada reuniao={reuniao} aoConcluir={aoAlterarReuniao} />
            </div>
            {!andamento.iniciar.disponivel && (
              <p id="explicacao-iniciar" className="text-sm">
                {andamento.iniciar.motivo}
              </p>
            )}
          </div>
        )}
        {reuniao.estado === 'EM_ANDAMENTO' && reuniao.modalidade === 'REMOTO' && (
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link to={`/agenda/${reuniao.reuniaoId}/sala`}>
                <VideoIcon aria-hidden="true" />
                Acessar sala do telematriciamento
              </Link>
            </Button>
          </div>
        )}
      </div>

      <p role="status" className={aviso ? 'rounded-lg bg-success-soft px-4 py-2 font-medium text-success-soft-foreground' : 'sr-only'}>
        {aviso}
      </p>
      <AvisosDeConflitoDaAlteracao avisos={avisosDeConflito} />
      {erro && <MensagemDeErro mensagem={erro} />}

      <section aria-labelledby="titulo-pauta" className="space-y-3 rounded-xl border bg-card p-4">
        <h2 id="titulo-pauta" tabIndex={-1} className="text-xl font-bold outline-none">
          Pauta da Reunião
        </h2>
        {reuniao.casos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {reuniao.estado === 'CANCELADA'
              ? 'Esta Reunião foi cancelada. Todos os Casos voltaram para Em análise.'
              : 'Nenhum Caso na pauta desta Reunião.'}
          </p>
        ) : (
          <ol className="divide-y rounded-lg border">
            {reuniao.casos.map((caso) => (
              <ItemDaPauta
                key={caso.casoId}
                reuniao={reuniao}
                caso={caso}
                andamento={andamento}
                selecionado={caso.casoId === casoDoRegistro}
                aoAlterar={aoAlterarReuniao}
                aoAbrir={() =>
                  concluir(
                    () => servico.reuniao.abrirDiscussao(sessao, { reuniaoId: reuniao.reuniaoId, casoId: caso.casoId }),
                    `Discussão do Caso ${caso.usuarioSus} aberta. Preencha o Registro do encontro.`,
                    () => {
                      setSelecionado(null)
                      focarRegistro()
                    },
                  )
                }
                aoVerRegistro={() => {
                  setSelecionado(caso.casoId)
                  focarRegistro()
                }}
                aoMarcarNaoDiscutido={() => setCasoNaoDiscutido(caso)}
              />
            ))}
          </ol>
        )}
      </section>

      <div ref={registro}>
        {casoDoRegistro ? (
          <RegistroDoEncontro
            key={casoDoRegistro}
            casoId={casoDoRegistro}
            aoEncerrar={(mensagem) => {
              setAviso(mensagem)
              setSelecionado(casoDoRegistro)
              setVersao((v) => v + 1)
              requestAnimationFrame(() => document.getElementById('titulo-pauta')?.focus())
            }}
          />
        ) : (
          reuniao.estado === 'EM_ANDAMENTO' &&
          reuniao.casos.some((c) => c.situacao === 'AGUARDANDO') && (
            <p className="rounded-xl border bg-card p-4">Abra a discussão de um Caso da pauta para preencher o Registro do encontro.</p>
          )
        )}
      </div>

      {(reuniao.estado === 'EM_ANDAMENTO' || reuniao.estado === 'REALIZADA') && (
        <AtaDaReuniao
          reuniaoId={reuniao.reuniaoId}
          encerrar={andamento.encerrar}
          aoSalvar={() => setVersao((v) => v + 1)}
          aoEncerrar={(mensagem) => {
            setAviso(mensagem)
            setSelecionado(null)
            setVersao((v) => v + 1)
            requestAnimationFrame(() => document.getElementById('titulo-reuniao')?.focus())
          }}
        />
      )}

      {casoNaoDiscutido && (
        <DialogoMarcarNaoDiscutido
          reuniaoId={reuniao.reuniaoId}
          caso={casoNaoDiscutido}
          aoCancelar={() => setCasoNaoDiscutido(null)}
          aoConfirmar={(mensagem) => {
            setCasoNaoDiscutido(null)
            setAviso(mensagem)
            setVersao((v) => v + 1)
            requestAnimationFrame(() => document.getElementById('titulo-pauta')?.focus())
          }}
        />
      )}
    </section>
  )
}

function ItemDaPauta({
  reuniao,
  caso,
  andamento,
  selecionado,
  aoAlterar,
  aoAbrir,
  aoVerRegistro,
  aoMarcarNaoDiscutido,
}: {
  reuniao: ReuniaoParaLeitura
  caso: CasoDaReuniao
  andamento: AndamentoDaReuniao
  selecionado: boolean
  aoAlterar: (alteracao: AlteracaoConcluida) => void
  aoAbrir: () => void
  aoVerRegistro: () => void
  aoMarcarNaoDiscutido: () => void
}) {
  const abrir = andamento.acoesDosCasos[caso.casoId]?.abrir
  const naoDiscutido = andamento.acoesDosCasos[caso.casoId]?.marcarNaoDiscutido
  const emAndamento = andamento.reuniao.estado === 'EM_ANDAMENTO'
  const idDaExplicacao = `explicacao-abrir-${caso.casoId}`
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-3">
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          <ClockIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
          {caso.horario} às {caso.fim} ({minutos(caso.duracaoEmMinutos)})
          <Badge className={`h-auto text-sm whitespace-normal ${COR_DA_SITUACAO[caso.situacao]}`}>{caso.rotuloDaSituacao}</Badge>
        </p>
        <p className="text-sm">
          Caso {caso.usuarioSus} · {caso.ubs} · {caso.protocolo ?? '—'}
        </p>
        {(caso.inicioReal || caso.fimReal) && (
          <p className="text-sm text-muted-foreground">
            {caso.inicioReal && `Discussão aberta às ${formatarHora(caso.inicioReal)}`}
            {caso.fimReal && ` · encerrada às ${formatarHora(caso.fimReal)}`}
          </p>
        )}
        {caso.situacao === 'NAO_DISCUTIDO' && (
          <p className="text-sm text-muted-foreground">Voltou para Em análise e pode ser agendado em outra Reunião.</p>
        )}
      </div>
      <AcoesDoCasoNaReuniaoAgendada reuniao={reuniao} caso={caso} aoConcluir={aoAlterar} />
      {emAndamento && caso.situacao === 'AGUARDANDO' && abrir && (
        <div className="flex flex-wrap items-start gap-2">
          <div className="max-w-xs space-y-1">
            <Button
              type="button"
              aria-disabled={!abrir.disponivel || undefined}
              aria-describedby={!abrir.disponivel ? idDaExplicacao : undefined}
              className="aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-input aria-disabled:bg-muted aria-disabled:text-muted-foreground"
              onClick={() => abrir.disponivel && aoAbrir()}
            >
              <PlayIcon aria-hidden="true" />
              Abrir discussão<span className="sr-only"> do Caso {caso.usuarioSus}</span>
            </Button>
            {!abrir.disponivel && (
              <p id={idDaExplicacao} className="text-sm">
                {abrir.motivo}
              </p>
            )}
          </div>
          {naoDiscutido?.disponivel && (
            <Button type="button" variant="outline" onClick={aoMarcarNaoDiscutido}>
              <SkipForwardIcon aria-hidden="true" />
              Marcar como não discutido<span className="sr-only"> o Caso {caso.usuarioSus}</span>
            </Button>
          )}
        </div>
      )}
      {caso.situacao === 'ENCERRADO' && !selecionado && (
        <Button type="button" variant="outline" onClick={aoVerRegistro}>
          <EyeIcon aria-hidden="true" />
          Ver Registro<span className="sr-only"> do Caso {caso.usuarioSus}</span>
        </Button>
      )}
    </li>
  )
}
