import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  ClipboardListIcon,
  ClockIcon,
  InfoIcon,
  ListChecksIcon,
  MessageSquareOffIcon,
  PlayIcon,
  RefreshCwIcon,
  SkipForwardIcon,
  VideoIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { AndamentoDaReuniao } from '@/servico/reuniao/andamento'
import type { CasoDaReuniao, SalaDoTelematriciamento } from '@/servico/reuniao/area'
import { MensagemDeErro } from '@/telas/organizacao/componentes'
import { RegistroDoEncontro } from '@/telas/registro/RegistroDoEncontro'
import { formatarHora } from '@/telas/solicitacao/formato'
import { DialogoMarcarNaoDiscutido } from './DialogoEncerrarReuniao'
import { dataComDiaDaSemana, minutos } from './formato'
import { GradeDeParticipantes } from './sala/GradeDeParticipantes'
import { PainelInformacoes } from './sala/PainelInformacoes'

type AbaDaSala = 'registro' | 'informacoes' | 'pauta'

const COR_DA_SITUACAO: Record<CasoDaReuniao['situacao'], string> = {
  AGUARDANDO: 'bg-muted text-foreground',
  EM_DISCUSSAO: 'bg-warning-soft text-warning-soft-foreground',
  ENCERRADO: 'bg-success-soft text-success-soft-foreground',
  NAO_DISCUTIDO: 'bg-info-soft text-info-soft-foreground',
}

function formatarCronometro(segundosTotais: number): string {
  const s = Math.max(0, Math.floor(segundosTotais))
  const horas = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  const segs = s % 60
  return [horas, mins, segs].map((n) => String(n).padStart(2, '0')).join(':')
}

function CronometroAoVivo({ inicioIso, agoraIso }: { inicioIso: string; agoraIso: string }) {
  const segundosIniciais = Math.max(0, Math.floor((new Date(agoraIso).getTime() - new Date(inicioIso).getTime()) / 1000))
  const [decorridos, setDecorridos] = useState(0)

  useEffect(() => {
    const inicioLocal = Date.now()
    const timer = window.setInterval(() => {
      setDecorridos(Math.floor((Date.now() - inicioLocal) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [inicioIso])

  return (
    <span className="inline-flex items-center gap-2 font-semibold tabular-nums">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-notificacao px-2.5 py-0.5 text-xs font-bold text-notificacao-foreground">
        <span aria-hidden="true" className="size-2 rounded-full bg-notificacao-foreground" />
        Ao vivo
      </span>
      <span aria-label="Tempo decorrido na sala">{formatarCronometro(segundosIniciais + decorridos)}</span>
    </span>
  )
}

/**
 * Sala simulada do telematriciamento com privacidade por Caso (págs. 24–29; US 107–111, 123; ADR 0009):
 * - Equipe da Reunião permanece na sala do início ao fim da Reunião remota, podendo abrir Casos,
 *   preencher o Registro, consultar Informações e encerrar cada Caso;
 * - Profissional da UBS só entra enquanto o seu Caso está EM_DISCUSSAO; antes vê espera sem dados
 *   dos outros Casos; ao encerrar o Caso, vê "A chamada foi encerrada" e sai.
 */
export function TelaSalaTelematriciamento() {
  const { reuniaoId = '' } = useParams()
  const [busca] = useSearchParams()
  const casoParam = busca.get('caso') ?? undefined
  const { sessao, conta } = useSessaoAutenticada()
  const servico = useServico()
  const [, setVersao] = useState(0)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aba, setAba] = useState<AbaDaSala>('registro')
  const [casoNaoDiscutido, setCasoNaoDiscutido] = useState<CasoDaReuniao | null>(null)
  const painelRef = useRef<HTMLDivElement>(null)

  const resultado = servico.reuniao.salaDaReuniao(sessao, reuniaoId, casoParam)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />

  const sala = resultado.dados
  const recarregar = () => setVersao((v) => v + 1)

  if (sala.acesso === 'AGUARDANDO') {
    return (
      <TelaDeEspera
        sala={sala}
        aviso={aviso}
        erro={erro}
        aoVerificar={() => {
          setErro(null)
          setAviso('Situação da sala atualizada.')
          recarregar()
        }}
        aoIniciar={() => {
          const iniciada = servico.reuniao.iniciar(sessao, sala.reuniaoId)
          if (!iniciada.ok) {
            setErro(iniciada.erro.mensagem)
            return
          }
          setErro(null)
          setAviso('Reunião iniciada. Você entrou na sala do telematriciamento.')
          recarregar()
        }}
      />
    )
  }

  if (sala.acesso === 'ENCERRADA') {
    return <TelaChamadaEncerrada sala={sala} />
  }

  const { casoEmDiscussao, andamento } = sala
  const daEquipe = sala.papel === 'EQUIPE'
  // Se não há Caso em discussão (só acontece para a Equipe), mostra a pauta da Reunião.
  const abaEfetiva: AbaDaSala = !casoEmDiscussao ? 'pauta' : aba === 'pauta' && !daEquipe ? 'registro' : aba

  function trocarAba(proxima: AbaDaSala) {
    setAba(proxima)
    requestAnimationFrame(() => painelRef.current?.querySelector<HTMLElement>('h2')?.focus())
  }

  function abrirDiscussao(caso: CasoDaReuniao) {
    const aberta = servico.reuniao.abrirDiscussao(sessao, { reuniaoId: sala.reuniaoId, casoId: caso.casoId })
    if (!aberta.ok) {
      setErro(aberta.erro.mensagem)
      return
    }
    setErro(null)
    setAviso(`Discussão do Caso ${caso.usuarioSus} aberta. Os participantes da UBS já podem entrar na sala.`)
    setAba('registro')
    recarregar()
    requestAnimationFrame(() => painelRef.current?.querySelector<HTMLElement>('h2')?.focus())
  }

  return (
    <section aria-labelledby="titulo-sala" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={daEquipe ? `/agenda/${sala.reuniaoId}` : '/agenda'}
          className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          {daEquipe ? 'Voltar para a Reunião e a Ata' : 'Voltar para a Agenda'}
        </Link>
        {!daEquipe && (
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            <RefreshCwIcon aria-hidden="true" />
            Atualizar sala
          </Button>
        )}
      </div>

      <header className="space-y-3 rounded-2xl bg-conteudo-topo p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h1 id="titulo-sala" tabIndex={-1} className="flex flex-wrap items-center gap-2 text-xl font-bold text-primary outline-none sm:text-2xl">
              <VideoIcon aria-hidden="true" className="size-7 shrink-0" />
              <span>Sala de Telematriciamento</span>
              {casoEmDiscussao && (
                <span className="text-foreground">
                  — Caso: {casoEmDiscussao.iniciaisDoUsuario ?? casoEmDiscussao.usuarioSus}
                </span>
              )}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <Badge className="h-auto bg-success-soft text-sm whitespace-normal text-success-soft-foreground">
                {sala.rotuloDoEstado}
              </Badge>
              <CronometroAoVivo inicioIso={sala.inicioDoCronometro} agoraIso={sala.agora} />
              <span className="text-muted-foreground">{sala.equipe.nome}</span>
            </div>
          </div>

          <nav aria-label="Painéis da sala" className="flex flex-wrap items-center gap-2">
            {daEquipe && andamento && (
              <Button
                type="button"
                variant={abaEfetiva === 'pauta' ? 'default' : 'outline'}
                aria-current={abaEfetiva === 'pauta' ? 'page' : undefined}
                onClick={() => trocarAba('pauta')}
              >
                <ListChecksIcon aria-hidden="true" />
                Pauta ({andamento.reuniao.casos.length})
              </Button>
            )}
            <Button
              type="button"
              variant={abaEfetiva === 'informacoes' ? 'default' : 'outline'}
              aria-current={abaEfetiva === 'informacoes' ? 'page' : undefined}
              aria-disabled={!casoEmDiscussao || undefined}
              aria-describedby={!casoEmDiscussao ? 'aviso-sem-caso-aberto' : undefined}
              className="aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-input aria-disabled:bg-muted aria-disabled:text-muted-foreground"
              onClick={() => casoEmDiscussao && trocarAba('informacoes')}
            >
              <InfoIcon aria-hidden="true" />
              Informações
            </Button>

            <div className="flex flex-col items-start">
              <Button
                type="button"
                variant="outline"
                aria-disabled="true"
                aria-describedby="chat-indisponivel"
                className="cursor-not-allowed border-dashed border-input bg-muted text-muted-foreground hover:bg-muted hover:text-muted-foreground"
                onClick={() => setAviso('Chat não disponível no protótipo.')}
              >
                <MessageSquareOffIcon aria-hidden="true" />
                Chat
              </Button>
              <span id="chat-indisponivel" className="text-xs text-muted-foreground">
                Não disponível no protótipo
              </span>
            </div>

            <div data-lado="equipe">
              <Button
                type="button"
                variant={abaEfetiva === 'registro' ? 'default' : 'outline'}
                aria-current={abaEfetiva === 'registro' ? 'page' : undefined}
                aria-disabled={!casoEmDiscussao || undefined}
                aria-describedby={!casoEmDiscussao ? 'aviso-sem-caso-aberto' : undefined}
                className="aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-input aria-disabled:bg-muted aria-disabled:text-muted-foreground"
                onClick={() => casoEmDiscussao && trocarAba('registro')}
              >
                <ClipboardListIcon aria-hidden="true" />
                Registro do encontro / Encaminhamentos
              </Button>
            </div>
          </nav>
        </div>
        {!casoEmDiscussao && (
          <p id="aviso-sem-caso-aberto" className="text-sm text-muted-foreground">
            Nenhum Caso em discussão no momento. Abra um Caso da pauta abaixo para exibir Informações e o Registro do encontro.
          </p>
        )}
      </header>

      <p role="status" className={aviso ? 'rounded-lg bg-success-soft px-4 py-2 font-medium text-success-soft-foreground' : 'sr-only'}>
        {aviso}
      </p>
      {erro && <MensagemDeErro mensagem={erro} />}

      <div className="grid gap-4 xl:grid-cols-[21rem_minmax(0,1fr)]">
        <GradeDeParticipantes
          participantes={sala.participantes}
          contaAtualId={conta.id}
          outrosParticipantes={casoEmDiscussao?.outrosParticipantes}
        />

        <div ref={painelRef} className="min-w-0">
          {abaEfetiva === 'registro' && casoEmDiscussao && (
            <RegistroDoEncontro
              key={casoEmDiscussao.casoId}
              casoId={casoEmDiscussao.casoId}
              aoEncerrar={() => {
                setAviso(
                  'Caso encerrado. Os participantes da UBS deixaram a sala; você continua na sala para abrir o próximo Caso ou ir para a Ata.',
                )
                setAba('pauta')
                recarregar()
                requestAnimationFrame(() => painelRef.current?.querySelector<HTMLElement>('h2')?.focus())
              }}
            />
          )}

          {abaEfetiva === 'informacoes' && casoEmDiscussao && (
            <PainelInformacoes key={casoEmDiscussao.casoId} caso={casoEmDiscussao} />
          )}

          {abaEfetiva === 'pauta' && daEquipe && andamento && (
            <PainelPautaNaSala
              andamento={andamento}
              aoAbrir={abrirDiscussao}
              aoMarcarNaoDiscutido={(caso) => setCasoNaoDiscutido(caso)}
            />
          )}
        </div>
      </div>

      {casoNaoDiscutido && (
        <DialogoMarcarNaoDiscutido
          reuniaoId={sala.reuniaoId}
          caso={casoNaoDiscutido}
          aoCancelar={() => setCasoNaoDiscutido(null)}
          aoConfirmar={(mensagem) => {
            setCasoNaoDiscutido(null)
            setAviso(mensagem)
            recarregar()
          }}
        />
      )}
    </section>
  )
}

function PainelPautaNaSala({
  andamento,
  aoAbrir,
  aoMarcarNaoDiscutido,
}: {
  andamento: AndamentoDaReuniao
  aoAbrir: (caso: CasoDaReuniao) => void
  aoMarcarNaoDiscutido: (caso: CasoDaReuniao) => void
}) {
  const { reuniao } = andamento
  const haPendentes = reuniao.casos.some((c) => c.situacao === 'AGUARDANDO' || c.situacao === 'EM_DISCUSSAO')

  return (
    <section aria-labelledby="titulo-pauta-sala" className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-pauta-sala" tabIndex={-1} className="text-xl font-bold text-primary outline-none">
          Pauta da Reunião na sala
        </h2>
        <Button asChild variant={haPendentes ? 'outline' : 'default'}>
          <Link to={`/agenda/${reuniao.reuniaoId}`}>
            {haPendentes ? 'Ver Reunião e Ata' : 'Ir para a Ata e encerrar a Reunião'}
          </Link>
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        A Equipe permanece na sala durante toda a Reunião. Os participantes da UBS de cada Caso só entram enquanto o seu Caso está em discussão.
      </p>
      <ol className="divide-y rounded-xl border">
        {reuniao.casos.map((caso) => {
          const abrir = andamento.acoesDosCasos[caso.casoId]?.abrir
          const naoDiscutido = andamento.acoesDosCasos[caso.casoId]?.marcarNaoDiscutido
          const idExplicacao = `explicacao-sala-abrir-${caso.casoId}`
          return (
            <li key={caso.casoId} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  <ClockIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  {caso.horario} às {caso.fim} ({minutos(caso.duracaoEmMinutos)})
                  <Badge className={`h-auto text-sm whitespace-normal ${COR_DA_SITUACAO[caso.situacao]}`}>
                    {caso.rotuloDaSituacao}
                  </Badge>
                </p>
                <p className="text-sm">
                  Caso {caso.usuarioSus} · {caso.ubs} · {caso.protocolo ?? '—'}
                </p>
                {(caso.inicioReal || caso.fimReal) && (
                  <p className="text-xs text-muted-foreground">
                    {caso.inicioReal && `Aberta às ${formatarHora(caso.inicioReal)}`}
                    {caso.fimReal && ` · encerrada às ${formatarHora(caso.fimReal)}`}
                  </p>
                )}
              </div>
              {caso.situacao === 'AGUARDANDO' && abrir && (
                <div className="flex flex-wrap items-start gap-2">
                  <div className="max-w-xs space-y-1">
                    <Button
                      type="button"
                      aria-disabled={!abrir.disponivel || undefined}
                      aria-describedby={!abrir.disponivel ? idExplicacao : undefined}
                      className="aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-input aria-disabled:bg-muted aria-disabled:text-muted-foreground"
                      onClick={() => abrir.disponivel && aoAbrir(caso)}
                    >
                      <PlayIcon aria-hidden="true" />
                      Abrir discussão<span className="sr-only"> do Caso {caso.usuarioSus}</span>
                    </Button>
                    {!abrir.disponivel && (
                      <p id={idExplicacao} className="text-xs">
                        {abrir.motivo}
                      </p>
                    )}
                  </div>
                  {naoDiscutido?.disponivel && (
                    <Button type="button" variant="outline" onClick={() => aoMarcarNaoDiscutido(caso)}>
                      <SkipForwardIcon aria-hidden="true" />
                      Marcar como não discutido<span className="sr-only"> o Caso {caso.usuarioSus}</span>
                    </Button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function TelaDeEspera({
  sala,
  aviso,
  erro,
  aoVerificar,
  aoIniciar,
}: {
  sala: Extract<SalaDoTelematriciamento, { acesso: 'AGUARDANDO' }>
  aviso: string
  erro: string | null
  aoVerificar: () => void
  aoIniciar: () => void
}) {
  const daEquipe = sala.papel === 'EQUIPE'
  return (
    <section aria-labelledby="titulo-sala-espera" className="space-y-4">
      <Link
        to={daEquipe ? `/agenda/${sala.reuniaoId}` : '/agenda'}
        className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        {daEquipe ? 'Voltar para a Reunião' : 'Voltar para a Agenda'}
      </Link>

      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border bg-card p-6 text-center sm:p-8">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-info-soft text-info-soft-foreground">
          <ClockIcon aria-hidden="true" className="size-8" />
        </div>
        <div className="space-y-2">
          <h1 id="titulo-sala-espera" className="text-2xl font-bold text-primary">
            Sala de Telematriciamento
          </h1>
          <p className="text-base font-medium">{sala.mensagem}</p>
        </div>

        <dl className="grid gap-3 rounded-xl bg-muted p-4 text-left text-sm sm:grid-cols-2">
          <div>
            <dt className="font-semibold">Equipe de matriciamento</dt>
            <dd>{sala.equipe.nome}</dd>
          </div>
          <div>
            <dt className="font-semibold">Data</dt>
            <dd>{dataComDiaDaSemana(sala.data)}</dd>
          </div>
          <div>
            <dt className="font-semibold">{daEquipe ? 'Início agendado' : 'Horário previsto do seu Caso'}</dt>
            <dd>
              {sala.caso ? `${sala.caso.horario} às ${sala.caso.fim} (${minutos(sala.caso.duracaoEmMinutos)})` : sala.horarioPrevisto}
            </dd>
          </div>
          {sala.caso && (
            <div>
              <dt className="font-semibold">Seu Caso</dt>
              <dd>
                {sala.caso.usuarioSus} · {sala.caso.protocolo ?? '—'}
              </dd>
            </div>
          )}
        </dl>

        <p role="status" className={aviso ? 'rounded-lg bg-success-soft px-4 py-2 text-sm font-medium text-success-soft-foreground' : 'sr-only'}>
          {aviso}
        </p>
        {erro && <MensagemDeErro mensagem={erro} />}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {daEquipe && sala.iniciar ? (
            <div className="space-y-1">
              <Button
                type="button"
                size="lg"
                aria-disabled={!sala.iniciar.disponivel || undefined}
                aria-describedby={!sala.iniciar.disponivel ? 'explicacao-iniciar-sala' : undefined}
                className="aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-input aria-disabled:bg-muted aria-disabled:text-muted-foreground"
                onClick={() => sala.iniciar?.disponivel && aoIniciar()}
              >
                <PlayIcon aria-hidden="true" />
                Iniciar reunião e entrar na sala
              </Button>
              {!sala.iniciar.disponivel && (
                <p id="explicacao-iniciar-sala" className="text-sm">
                  {sala.iniciar.motivo}
                </p>
              )}
            </div>
          ) : (
            <Button type="button" size="lg" onClick={aoVerificar}>
              <RefreshCwIcon aria-hidden="true" />
              Verificar novamente
            </Button>
          )}
          {sala.caso && (
            <Button asChild variant="outline" size="lg">
              <Link to={`/solicitacoes/${sala.caso.casoId}/caso`}>Voltar ao Caso</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="lg">
            <Link to="/agenda">Voltar para a Agenda</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}

function TelaChamadaEncerrada({
  sala,
}: {
  sala: Extract<SalaDoTelematriciamento, { acesso: 'ENCERRADA' }>
}) {
  const daEquipe = sala.papel === 'EQUIPE'
  return (
    <section aria-labelledby="titulo-chamada-encerrada" className="space-y-4">
      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border bg-card p-6 text-center sm:p-8">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-success-soft text-success-soft-foreground">
          <CheckCircle2Icon aria-hidden="true" className="size-9" />
        </div>
        <div className="space-y-2">
          <h1 id="titulo-chamada-encerrada" className="text-2xl font-bold text-primary sm:text-3xl">
            {sala.titulo}
          </h1>
          <p className="text-base">{sala.mensagem}</p>
          {sala.fimReal && (
            <p className="text-sm text-muted-foreground">
              Encerrada em {dataComDiaDaSemana(sala.data)}, às {formatarHora(sala.fimReal)} · {sala.equipe.nome}
            </p>
          )}
        </div>

        {sala.caso && (
          <p className="text-sm font-medium">
            Caso {sala.caso.usuarioSus} · Protocolo {sala.caso.protocolo ?? '—'}
          </p>
        )}

        {sala.caso?.construirPts === 'SIM' && (
          <div className="rounded-xl bg-accent p-4 text-left text-accent-foreground">
            <p className="font-bold">Construção de Projeto Terapêutico Singular (PTS)</p>
            <p className="text-sm">
              No Registro do encontro foi indicada a construção do PTS para este Caso. A equipe poderá acompanhá-lo na tela do Caso.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {daEquipe ? (
            <Button asChild size="lg">
              <Link to={`/agenda/${sala.reuniaoId}`}>Ver a Reunião e a Ata</Link>
            </Button>
          ) : (
            <>
              {sala.caso?.situacao === 'ENCERRADO' && (
                <Button asChild size="lg">
                  <Link to={`/solicitacoes/${sala.caso.casoId}/registro`}>Ler o Registro do encontro</Link>
                </Button>
              )}
              {sala.caso && (
                <Button asChild variant="outline" size="lg">
                  <Link to={`/solicitacoes/${sala.caso.casoId}/caso`}>Voltar ao Caso</Link>
                </Button>
              )}
            </>
          )}
          <Button asChild variant="outline" size="lg">
            <Link to="/agenda">Sair da sala (ir para a Agenda)</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
