import {
  ArrowRightIcon,
  BellRingIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChartColumnIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  FileTextIcon,
  FolderOpenIcon,
  HospitalIcon,
  MegaphoneIcon,
  NetworkIcon,
  PlusIcon,
  StarIcon,
  UsersRoundIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { rotasDasTelas } from '@/navegacao/rotas'
import { permite } from '@/navegacao/tipos'
import { FaixaTelematriciamentoAgendado } from '@/telas/reuniao/FaixaTelematriciamentoAgendado'
import { TabelaDeCasos } from '@/telas/solicitacao/TabelaDeCasos'

/** Quantos Casos "Minhas Solicitações" mostra; "Ver todas" leva à lista completa. */
const CASOS_NA_TELA_INICIAL = 5

/**
 * Tela inicial do Profissional da UBS (pág. 10; US 30, 32): saudação, atalhos, "Minhas Solicitações"
 * (os Casos mais recentes da UBS, de todas as eSF) e os cards só de aparência, marcados como fora do
 * escopo do protótipo.
 */
export function TelaInicioUbs() {
  const { sessao, conta } = useSessaoAutenticada()
  const servico = useServico()
  const resultado = servico.organizacao.minhaUbs(sessao)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const casos = servico.caso.casosDaUbs(sessao)
  if (!casos.ok) return <ErroDoServico erro={casos.erro} />
  const { ubs, esf, regiao } = resultado.dados
  // A Agenda chega com a Reunião de matriciamento: até lá, o atalho avisa em vez de levar a uma tela vazia.
  const temAgenda = rotasDasTelas.some((rota) => rota.caminho === 'agenda' && permite(rota.perfis, conta.perfil))

  return (
    <div className="space-y-6">
      <section aria-labelledby="titulo-inicio" className="space-y-3 rounded-2xl bg-conteudo-topo p-6 sm:p-8">
        <h1 id="titulo-inicio" className="text-2xl font-bold text-primary sm:text-3xl">
          Olá, Equipe da UBS!
        </h1>
        <p className="text-lg font-semibold">Bem-vinda ao Telematriciamento.</p>
        <p className="text-muted-foreground">
          Aqui você encontra apoio técnico-pedagógico e assistencial para compartilhar saberes, construir soluções e
          fortalecer o cuidado em rede.
        </p>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 pt-2 text-sm">
          <div className="flex gap-1">
            <dt className="font-semibold">Unidade de Saúde:</dt>
            <dd>{ubs.nome}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="font-semibold">Equipe solicitante:</dt>
            <dd>{esf.nome}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="font-semibold">Região:</dt>
            <dd>{regiao.nome}</dd>
          </div>
        </dl>
      </section>

      <FaixaTelematriciamentoAgendado />

      <nav aria-label="Atalhos">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <Atalho para="/solicitacoes/nova" icone={<PlusIcon />}>
            Nova Solicitação de Apoio
          </Atalho>
          {temAgenda ? (
            <Atalho para="/agenda" icone={<CalendarDaysIcon />}>
              Consultar Agenda
            </Atalho>
          ) : (
            <li className="flex h-full items-center gap-3 rounded-xl border border-dashed bg-card p-4">
              <Icone>
                <CalendarDaysIcon />
              </Icone>
              <span>
                <span className="block font-semibold">Consultar Agenda</span>
                <span className="block text-sm text-muted-foreground">Chega com a Reunião de matriciamento.</span>
              </span>
            </li>
          )}
          <Atalho para="/solicitacoes" icone={<FolderOpenIcon />}>
            Acompanhar Casos
          </Atalho>
          <Atalho para="/educacao-permanente" icone={<BookOpenIcon />}>
            Acessar Educação Permanente
          </Atalho>
          <Atalho para="/relatorios" icone={<ChartColumnIcon />}>
            Visualizar Indicadores
          </Atalho>
        </ul>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section aria-labelledby="titulo-minhas-solicitacoes" className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="titulo-minhas-solicitacoes" className="flex items-center gap-2 text-xl font-bold">
              <FileTextIcon aria-hidden="true" className="size-6 text-primary" />
              Minhas Solicitações
            </h2>
            <Link
              to="/solicitacoes"
              className="flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline"
            >
              Ver todas<span className="sr-only"> as Solicitações</span>
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <p className="text-sm text-muted-foreground">As Solicitações mais recentes da UBS, de todas as eSF.</p>
          {casos.dados.length === 0 ? (
            <p className="rounded-xl border bg-card p-4">Nenhuma Solicitação ainda. Comece uma Nova Solicitação de Apoio.</p>
          ) : (
            <TabelaDeCasos
              casos={casos.dados.slice(0, CASOS_NA_TELA_INICIAL)}
              rotulo="Tabela de Minhas Solicitações"
            />
          )}
        </section>

        <ForaDoEscopo id="rede-de-apoio" icone={<NetworkIcon />} titulo="Rede de Apoio">
          <p className="text-sm">Conecte-se com as equipes de referência.</p>
          <ul className="grid grid-cols-3 gap-2 text-center text-sm">
            <li className="space-y-1">
              <Icone>
                <UsersRoundIcon />
              </Icone>
              <span className="block">Equipe Matriciadora</span>
            </li>
            <li className="space-y-1">
              <Icone>
                <HospitalIcon />
              </Icone>
              <span className="block">Outras Equipes da APS</span>
            </li>
            <li className="space-y-1">
              <Icone>
                <ClipboardListIcon />
              </Icone>
              <span className="block">Serviços Especializados</span>
            </li>
          </ul>
        </ForaDoEscopo>

        <ForaDoEscopo id="indicadores" icone={<ChartColumnIcon />} titulo="Indicadores da Unidade">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Indicador valor="1.248" rotulo="Usuários cadastrados" />
            <Indicador valor="87%" rotulo="Acompanhamento PTS" />
            <Indicador valor="92%" rotulo="Absenteísmo" />
            <Indicador valor="4,8" rotulo="Satisfação dos usuários" icone={<StarIcon />} />
          </dl>
        </ForaDoEscopo>

        <ForaDoEscopo id="avisos" icone={<MegaphoneIcon />} titulo="Avisos e Novidades">
          <ul className="space-y-2 text-sm">
            <li className="flex gap-2">
              <BellRingIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
              Nova agenda de teleconsultorias disponível
            </li>
            <li className="flex gap-2">
              <BellRingIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
              Curso: Atenção Integral à Saúde da Pessoa Idosa
            </li>
            <li className="flex gap-2">
              <BellRingIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
              Atualização de protocolo: Saúde Mental
            </li>
          </ul>
        </ForaDoEscopo>
      </div>
    </div>
  )
}

function Icone({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="mx-auto flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground [&_svg]:size-5"
    >
      {children}
    </span>
  )
}

function Atalho({ para, icone, children }: { para: string; icone: ReactNode; children: ReactNode }) {
  return (
    <li>
      <Link
        to={para}
        className="flex h-full items-center gap-3 rounded-xl border bg-card p-4 font-semibold transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring"
      >
        <Icone>{icone}</Icone>
        <span className="flex-1">{children}</span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  )
}

/** Card desenhado pelos clientes, mas fora do escopo do protótipo (US 32): o conteúdo é ilustrativo. */
function ForaDoEscopo({ id, icone, titulo, children }: { id: string; icone: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={`titulo-${id}`}
      aria-describedby={`aviso-${id}`}
      className="min-w-0 space-y-3 rounded-xl border border-dashed bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`titulo-${id}`} className="flex items-center gap-2 text-xl font-bold">
          <span aria-hidden="true" className="text-primary [&_svg]:size-6">
            {icone}
          </span>
          {titulo}
        </h2>
        <Badge id={`aviso-${id}`} variant="outline" className="h-auto whitespace-normal">
          Fora do escopo do protótipo
        </Badge>
      </div>
      {children}
    </section>
  )
}

function Indicador({ valor, rotulo, icone }: { valor: string; rotulo: string; icone?: ReactNode }) {
  return (
    <div className="flex flex-col-reverse items-center rounded-lg bg-muted p-3 text-center">
      <dt className="text-sm">{rotulo}</dt>
      <dd className="flex items-center gap-1 text-xl font-bold">
        {icone && (
          <span aria-hidden="true" className="text-primary [&_svg]:size-4">
            {icone}
          </span>
        )}
        {valor}
      </dd>
    </div>
  )
}
