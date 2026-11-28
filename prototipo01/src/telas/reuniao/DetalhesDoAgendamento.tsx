import {
  ArrowLeftIcon,
  CalendarDaysIcon,
  ClipboardListIcon,
  ClockIcon,
  GoalIcon,
  MapPinIcon,
  MonitorIcon,
  TriangleAlertIcon,
  UserRoundIcon,
  UsersRoundIcon,
  VideoIcon,
  type LucideIcon,
} from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { PessoaDaReuniao, ReuniaoParaLeitura } from '@/servico/reuniao/area'
import { COR_DO_RISCO } from '@/telas/caso/CabecalhoDoCaso'
import { RISCOS, rotuloDe } from '@/telas/solicitacao/rotulos'
import { dataComDiaDaSemana, minutos, ROTULO_DA_MODALIDADE } from './formato'

/**
 * "Ver detalhes do agendamento" e o modal "Detalhes do agendamento de matriciamento" (pág. 22;
 * US 69, 102): o encontro, a Equipe participante, os participantes da UBS e o horário do Caso. O
 * serviço devolve só este Caso da Reunião, nunca os outros (US 103).
 */
export function VerDetalhesDoAgendamento({
  casoId,
  variante = 'outline',
  rotulo = 'Ver detalhes do agendamento',
}: {
  casoId: string
  variante?: 'outline' | 'default'
  rotulo?: string
}) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <Button type="button" variant={variante} onClick={() => setAberto(true)} className="h-auto min-h-9 whitespace-normal">
        <CalendarDaysIcon aria-hidden="true" />
        {rotulo}
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-4xl">
          {aberto && <Detalhes casoId={casoId} />}
        </DialogContent>
      </Dialog>
    </>
  )
}

function Detalhes({ casoId }: { casoId: string }) {
  const { sessao, conta } = useSessaoAutenticada()
  const servico = useServico()
  const [resultado] = useState(() => servico.reuniao.agendamentoDoCaso(sessao, casoId))
  const cabecalho = (
    <DialogHeader className="pr-8">
      <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
        <CalendarDaysIcon aria-hidden="true" className="size-7 shrink-0 text-primary" />
        Detalhes do agendamento de matriciamento
      </DialogTitle>
      <DialogDescription className="text-base text-foreground">
        Confira as informações do encontro, a equipe participante e os objetivos definidos.
      </DialogDescription>
    </DialogHeader>
  )
  if (!resultado.ok) {
    return (
      <>
        {cabecalho}
        <ErroDoServico erro={resultado.erro} />
      </>
    )
  }
  if (!resultado.dados) {
    return (
      <>
        {cabecalho}
        <p>Este Caso não tem Reunião agendada.</p>
      </>
    )
  }
  const reuniao = resultado.dados
  const caso = reuniao.casos[0]
  const daEquipeDaReuniao =
    reuniao.profissionalDeReferencia?.contaId === conta.id || reuniao.composicao.some((p) => p.contaId === conta.id)
  const participaDaUbs = conta.perfil === 'PROFISSIONAL_UBS' && caso.participantesDaUbs.some((p) => p.contaId === conta.id)
  const mostrarSala =
    reuniao.modalidade === 'REMOTO' && ((daEquipeDaReuniao && reuniao.estado === 'EM_ANDAMENTO') || participaDaUbs)
  const destinoDaSala = participaDaUbs ? `/agenda/${reuniao.reuniaoId}/sala?caso=${caso.casoId}` : `/agenda/${reuniao.reuniaoId}/sala`

  return (
    <>
      {cabecalho}
      <ConteudoDoAgendamento reuniao={reuniao} />
      <DialogFooter className="sm:justify-between">
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg">
            <ArrowLeftIcon aria-hidden="true" />
            Voltar
          </Button>
        </DialogClose>
        {mostrarSala && (
          <Button asChild size="lg">
            <Link to={destinoDaSala}>
              <VideoIcon aria-hidden="true" />
              Acessar sala do telematriciamento
            </Link>
          </Button>
        )}
      </DialogFooter>
    </>
  )
}

function ConteudoDoAgendamento({ reuniao }: { reuniao: ReuniaoParaLeitura }) {
  const caso = reuniao.casos[0]
  const equipe = [reuniao.profissionalDeReferencia, ...reuniao.composicao].filter((p): p is PessoaDaReuniao => p !== null)
  const outros: string[] = [
    caso.participantes.usuario && 'Usuário(a)',
    caso.participantes.familia && 'Família ou responsável',
    caso.participantes.outros && `Outros: ${caso.participantes.outros}`,
  ].filter((texto): texto is string => !!texto)

  return (
    <div className="space-y-4">
      <dl className="grid gap-3 rounded-xl bg-muted p-4 sm:grid-cols-3">
        <Item icone={UserRoundIcon} rotulo="Caso">
          {caso.usuarioSus}
        </Item>
        <Item icone={ClipboardListIcon} rotulo="Solicitação">
          {caso.protocolo ?? '—'}
        </Item>
        <Item icone={TriangleAlertIcon} rotulo="Risco">
          {caso.classificacaoDeRisco ? (
            <span className={`inline-block rounded-full px-3 py-0.5 font-semibold ${COR_DO_RISCO[caso.classificacaoDeRisco]}`}>
              {rotuloDe(RISCOS, caso.classificacaoDeRisco)}
            </span>
          ) : (
            '—'
          )}
        </Item>
      </dl>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <Secao titulo="Informações do encontro" icone={CalendarDaysIcon}>
            <dl className="space-y-2">
              <Item icone={CalendarDaysIcon} rotulo="Data">
                {dataComDiaDaSemana(reuniao.data)}
              </Item>
              <Item icone={ClockIcon} rotulo="Horário do seu Caso">
                {caso.horario} às {caso.fim} ({minutos(caso.duracaoEmMinutos)})
              </Item>
              <Item icone={MonitorIcon} rotulo="Modalidade">
                <span className="inline-block rounded-full bg-success-soft px-3 py-0.5 font-semibold text-success-soft-foreground">
                  {ROTULO_DA_MODALIDADE[reuniao.modalidade]}
                </span>
              </Item>
              <Item icone={MapPinIcon} rotulo="Local">
                {reuniao.local ?? (
                  <>
                    Sala virtual da plataforma Telematriciamento
                    <span className="block text-sm text-muted-foreground">
                      O acesso fica disponível no dia e no horário agendados.
                    </span>
                  </>
                )}
              </Item>
            </dl>
          </Secao>
          <Secao titulo="Objetivos do encontro" icone={GoalIcon}>
            <p className="whitespace-pre-line">{caso.objetivos}</p>
          </Secao>
        </div>
        <div className="min-w-0 space-y-4">
          <Secao titulo={`Equipe de matriciamento (${reuniao.equipe.nome})`} icone={UsersRoundIcon}>
            <ListaDePessoas pessoas={equipe} />
          </Secao>
          <Secao titulo="Participantes da UBS" icone={UsersRoundIcon}>
            {caso.participantesDaUbs.length > 0 ? (
              <ListaDePessoas pessoas={caso.participantesDaUbs} />
            ) : (
              <p className="text-sm text-muted-foreground">A Equipe da UBS não foi marcada como participante.</p>
            )}
            {outros.length > 0 && (
              <>
                <h4 className="pt-2 font-semibold">Também participam</h4>
                <ul className="list-disc pl-5">
                  {outros.map((texto) => (
                    <li key={texto}>{texto}</li>
                  ))}
                </ul>
              </>
            )}
          </Secao>
        </div>
      </div>
    </div>
  )
}

function Secao({ titulo, icone: Icone, children }: { titulo: string; icone: LucideIcon; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-2 rounded-xl border p-4">
      <h3 id={id} className="flex items-center gap-2 text-lg font-bold">
        <Icone aria-hidden="true" className="size-6 shrink-0 text-primary" />
        {titulo}
      </h3>
      {children}
    </section>
  )
}

function Item({ icone: Icone, rotulo, children }: { icone: LucideIcon; rotulo: string; children: ReactNode }) {
  return (
    <div className="relative min-w-0 pl-8">
      <dt className="text-sm font-semibold">
        <Icone aria-hidden="true" className="absolute top-0.5 left-0 size-5 text-primary" />
        {rotulo}
      </dt>
      <dd className="break-words">{children}</dd>
    </div>
  )
}

function ListaDePessoas({ pessoas }: { pessoas: PessoaDaReuniao[] }) {
  return (
    <ul className="divide-y">
      {pessoas.map((pessoa) => (
        <li key={pessoa.contaId} className="flex flex-wrap items-center gap-x-3 py-1.5">
          <UserRoundIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <span className="font-semibold">{pessoa.nome}</span>
          <span className="text-muted-foreground">{pessoa.categoriaProfissional}</span>
        </li>
      ))}
    </ul>
  )
}
