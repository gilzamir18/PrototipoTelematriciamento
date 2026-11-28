import { ArrowRightIcon, CalendarDaysIcon, ClockIcon, MapPinIcon, MessagesSquareIcon, UsersRoundIcon, VideoIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { ReuniaoParaLeitura } from '@/servico/reuniao/area'
import { VerDetalhesDoAgendamento } from './DetalhesDoAgendamento'
import { dataComDiaDaSemana, minutos, ROTULO_DA_MODALIDADE } from './formato'

/**
 * Agenda (US 101): as Reuniões de matriciamento em que a Conta está envolvida, da mais próxima à
 * mais distante. A Equipe vê todos os Casos de cada Reunião e abre cada um na Gestão; a UBS vê só
 * os Casos da sua UBS (US 103) e abre os detalhes do agendamento.
 */
export function TelaAgenda() {
  const { sessao, conta } = useSessaoAutenticada()
  const servico = useServico()
  const agenda = servico.reuniao.agenda(sessao)
  if (!agenda.ok) return <ErroDoServico erro={agenda.erro} />
  const daEquipe = conta.perfil !== 'PROFISSIONAL_UBS'

  return (
    <section aria-labelledby="titulo-agenda" className="space-y-4">
      <div className="space-y-1 rounded-2xl bg-conteudo-topo p-6">
        <h1 id="titulo-agenda" className="flex items-center gap-2 text-2xl font-bold text-primary sm:text-3xl">
          <CalendarDaysIcon aria-hidden="true" className="size-8 shrink-0" />
          Agenda
        </h1>
        <p className="text-muted-foreground">
          {daEquipe
            ? 'As Reuniões de matriciamento em que você está envolvido(a), com o horário de cada Caso.'
            : 'As Reuniões de matriciamento com Casos da sua UBS, com o horário de cada um.'}
        </p>
      </div>
      {agenda.dados.length === 0 ? (
        <p className="rounded-xl border bg-card p-4">Nenhuma Reunião de matriciamento na sua Agenda.</p>
      ) : (
        <ul className="space-y-4" aria-label="Reuniões de matriciamento">
          {agenda.dados.map((reuniao) => (
            <li key={reuniao.reuniaoId}>
              <CartaoDaReuniao reuniao={reuniao} daEquipe={daEquipe} contaId={conta.id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function CartaoDaReuniao({ reuniao, daEquipe, contaId }: { reuniao: ReuniaoParaLeitura; daEquipe: boolean; contaId: string }) {
  const titulo = `titulo-reuniao-${reuniao.reuniaoId}`
  const composicao = [reuniao.profissionalDeReferencia, ...reuniao.composicao]
    .filter((pessoa) => pessoa !== null)
    .map((pessoa) => `${pessoa.nome} (${pessoa.categoriaProfissional})`)
    .join(', ')
  return (
    <article aria-labelledby={titulo} className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={titulo} className="text-xl font-bold">
          {dataComDiaDaSemana(reuniao.data)} · {reuniao.inicio}
          {reuniao.fimPrevisto && ` às ${reuniao.fimPrevisto}`}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Badge className="h-auto bg-success-soft text-sm whitespace-normal text-success-soft-foreground">{reuniao.rotuloDoEstado}</Badge>
          <Badge variant="outline" className="h-auto text-sm whitespace-normal">
            {ROTULO_DA_MODALIDADE[reuniao.modalidade]}
          </Badge>
        </div>
      </div>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div className="relative pl-6">
          <dt className="font-semibold">
            <UsersRoundIcon aria-hidden="true" className="absolute top-0.5 left-0 size-4 text-primary" />
            Equipe de matriciamento ({reuniao.equipe.nome})
          </dt>
          <dd>{composicao}</dd>
        </div>
        <div className="relative pl-6">
          <dt className="font-semibold">
            <MapPinIcon aria-hidden="true" className="absolute top-0.5 left-0 size-4 text-primary" />
            Local
          </dt>
          <dd>{reuniao.local ?? 'Sala virtual da plataforma'}</dd>
        </div>
      </dl>
      <h3 className="font-semibold">{daEquipe ? 'Casos da Reunião' : reuniao.casos.length === 1 ? 'Caso da sua UBS' : 'Casos da sua UBS'}</h3>
      <ul className="divide-y rounded-lg border">
        {reuniao.casos.map((caso) => (
          <li key={caso.casoId} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-semibold">
                <ClockIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                {caso.horario} às {caso.fim} ({minutos(caso.duracaoEmMinutos)})
              </p>
              <p className="text-sm">
                Caso {caso.usuarioSus} · {caso.ubs} · {caso.protocolo ?? '—'}
              </p>
            </div>
            {daEquipe ? (
              <Link
                to={`/equipe/casos/${caso.casoId}?aba=${caso.situacao === 'ENCERRADO' ? 'EM_ACOMPANHAMENTO' : caso.situacao === 'NAO_DISCUTIDO' ? 'EM_ANALISE' : 'EM_AGENDAMENTO'}`}
                className="flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline"
              >
                Abrir o Caso<span className="sr-only"> {caso.usuarioSus}</span>
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Link>
            ) : caso.situacao === 'ENCERRADO' ? (
              <Link
                to={`/solicitacoes/${caso.casoId}/registro`}
                className="flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline"
              >
                Ler o Registro do encontro<span className="sr-only"> do Caso {caso.usuarioSus}</span>
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Link>
            ) : caso.situacao === 'NAO_DISCUTIDO' ? (
              <Link
                to={`/solicitacoes/${caso.casoId}/caso`}
                className="flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline"
              >
                Abrir o Caso<span className="sr-only"> {caso.usuarioSus}</span>
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Link>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {reuniao.modalidade === 'REMOTO' && caso.participantesDaUbs.some((p) => p.contaId === contaId) && (
                  <Button asChild size="sm">
                    <Link to={`/agenda/${reuniao.reuniaoId}/sala?caso=${caso.casoId}`}>
                      <VideoIcon aria-hidden="true" />
                      Acessar sala do telematriciamento
                      <span className="sr-only"> do Caso {caso.usuarioSus}</span>
                    </Link>
                  </Button>
                )}
                <VerDetalhesDoAgendamento casoId={caso.casoId} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {daEquipe && (
        <div className="flex flex-wrap items-center gap-2">
          {reuniao.modalidade === 'REMOTO' && reuniao.estado === 'EM_ANDAMENTO' && (
            <Button asChild>
              <Link to={`/agenda/${reuniao.reuniaoId}/sala`}>
                <VideoIcon aria-hidden="true" />
                Acessar sala do telematriciamento
                <span className="sr-only"> de {dataComDiaDaSemana(reuniao.data)}</span>
              </Link>
            </Button>
          )}
          <Button asChild variant={reuniao.estado === 'EM_ANDAMENTO' && reuniao.modalidade !== 'REMOTO' ? 'default' : 'outline'}>
            <Link to={`/agenda/${reuniao.reuniaoId}`}>
              <MessagesSquareIcon aria-hidden="true" />
              {reuniao.estado === 'AGENDADA'
                ? 'Abrir a Reunião'
                : reuniao.estado === 'EM_ANDAMENTO'
                  ? 'Conduzir a Reunião'
                  : 'Ver a Reunião e a Ata'}
              <span className="sr-only"> de {dataComDiaDaSemana(reuniao.data)}</span>
            </Link>
          </Button>
        </div>
      )}
    </article>
  )
}
