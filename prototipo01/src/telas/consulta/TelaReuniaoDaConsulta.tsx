import { ArrowLeftIcon, ArrowRightIcon, ClockIcon, EyeIcon, MapPinIcon, MessagesSquareIcon, UsersRoundIcon } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { CasoDaReuniao } from '@/servico/reuniao/area'
import { AtaDaReuniao } from '@/telas/reuniao/AtaDaReuniao'
import { dataComDiaDaSemana, minutos, ROTULO_DA_MODALIDADE } from '@/telas/reuniao/formato'
import { formatarHora } from '@/telas/solicitacao/formato'

const COR_DA_SITUACAO: Record<CasoDaReuniao['situacao'], string> = {
  AGUARDANDO: 'bg-muted text-foreground',
  EM_DISCUSSAO: 'bg-warning-soft text-warning-soft-foreground',
  ENCERRADO: 'bg-success-soft text-success-soft-foreground',
  NAO_DISCUTIDO: 'bg-info-soft text-info-soft-foreground',
}

/**
 * A Reunião e a Ata vistas pelo Coordenador da RAPS (US 23): todos os Casos, os horários reais e a
 * Ata da Reunião, só para leitura, sem nenhuma ação de alteração.
 */
export function TelaReuniaoDaConsulta() {
  const { reuniaoId = '' } = useParams()
  const { search } = useLocation()
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const resultado = servico.consulta.abrirReuniao(sessao, reuniaoId)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const reuniao = resultado.dados
  const temAta = reuniao.estado === 'EM_ANDAMENTO' || reuniao.estado === 'REALIZADA'

  return (
    <section aria-labelledby="titulo-reuniao-consulta" className="space-y-4">
      <div className="space-y-3 rounded-2xl bg-conteudo-topo p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="titulo-reuniao-consulta" className="flex items-center gap-2 text-2xl font-bold text-primary sm:text-3xl">
            <MessagesSquareIcon aria-hidden="true" className="size-8 shrink-0" />
            Reunião de matriciamento
          </h1>
          <div className="flex flex-wrap gap-2">
            <Badge className="h-auto bg-success-soft text-sm whitespace-normal text-success-soft-foreground">{reuniao.rotuloDoEstado}</Badge>
            <Badge variant="outline" className="h-auto bg-background text-sm whitespace-normal">
              {ROTULO_DA_MODALIDADE[reuniao.modalidade]}
            </Badge>
          </div>
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-semibold">Região</dt>
            <dd>{reuniao.regiao.nome}</dd>
          </div>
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
            <dt className="font-semibold">Início e fim reais</dt>
            <dd>
              {reuniao.inicioReal
                ? `${formatarHora(reuniao.inicioReal)}${reuniao.fimReal ? ` às ${formatarHora(reuniao.fimReal)}` : ' (em andamento)'}`
                : 'Ainda não iniciada'}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-semibold">
              <MapPinIcon aria-hidden="true" className="mr-1 inline size-4 text-primary" />
              Local
            </dt>
            <dd>{reuniao.local ?? 'Sala virtual da plataforma'}</dd>
          </div>
          <div className="sm:col-span-2">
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

        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <EyeIcon aria-hidden="true" className="size-4 shrink-0" />
          Consulta da Coordenação da RAPS: só para leitura.
        </p>
      </div>

      <section aria-labelledby="titulo-pauta-consulta" className="space-y-3 rounded-xl border bg-card p-4">
        <h2 id="titulo-pauta-consulta" className="text-xl font-bold">
          Pauta da Reunião
        </h2>
        <ol className="divide-y rounded-lg border">
          {reuniao.casos.map((caso) => (
            <li key={caso.casoId} className="flex flex-wrap items-center justify-between gap-3 p-3">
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
              </div>
              <Link
                to={`/coordenacao/casos/${caso.casoId}`}
                className="flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline"
              >
                Abrir o Caso<span className="sr-only"> {caso.usuarioSus}</span>
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {temAta ? (
        <AtaDaReuniao reuniaoId={reuniao.reuniaoId} />
      ) : (
        <p className="rounded-xl border bg-card p-4">Esta Reunião ainda não foi iniciada: a Ata da Reunião ainda não existe.</p>
      )}

      <Button asChild variant="outline" size="lg">
        <Link to={{ pathname: '/coordenacao/reunioes', search }}>
          <ArrowLeftIcon aria-hidden="true" />
          Voltar para Reuniões e Atas
        </Link>
      </Button>
    </section>
  )
}
