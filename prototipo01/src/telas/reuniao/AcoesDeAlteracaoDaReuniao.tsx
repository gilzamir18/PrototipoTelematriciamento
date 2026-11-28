import {
  CalendarClockIcon,
  CalendarX2Icon,
  ClockIcon,
  TriangleAlertIcon,
  UserMinusIcon,
  UsersRoundIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { CODIGOS, type Erro } from '@/servico'
import type { AvisoDeConflito, CasoDaReuniao, ReuniaoParaLeitura } from '@/servico/reuniao/area'
import { MensagemDeErro } from '@/telas/organizacao/componentes'
import { useFocoNoPrimeiroErro } from '@/telas/organizacao/formulario'
import { descritoPor, ErroDoCampo, Obrigatorio } from '@/telas/solicitacao/campos'
import { dataComDiaDaSemana, minutos } from './formato'

/** `true` se o serviço deixa a Conta alterar a Reunião agora (Profissional de Referência da Equipe, Reunião AGENDADA). */
function useReuniaoAlteravel(reuniaoId: string): boolean {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const opcoes = servico.reuniao.opcoesDeAlteracao(sessao, reuniaoId)
  return opcoes.ok && opcoes.dados.alteravel
}

/** Resultado anunciado na TelaDaReuniao após concluir uma alteração (US 96–100). */
export interface AlteracaoConcluida {
  mensagem: string
  avisos?: AvisoDeConflito[]
  focar?: 'reuniao' | 'pauta'
}

/**
 * Ações do Profissional de Referência sobre uma Reunião AGENDADA (US 96, 98, 100):
 * Reagendar, Alterar composição e Cancelar reunião.
 */
export function AcoesDaReuniaoAgendada({
  reuniao,
  aoConcluir,
}: {
  reuniao: ReuniaoParaLeitura
  aoConcluir: (resultado: AlteracaoConcluida) => void
}) {
  if (!useReuniaoAlteravel(reuniao.reuniaoId)) return null

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DialogoReagendar reuniao={reuniao} aoConcluir={aoConcluir} />
      <DialogoComposicao reuniao={reuniao} aoConcluir={aoConcluir} />
      <DialogoCancelarReuniao reuniao={reuniao} aoConcluir={aoConcluir} />
    </div>
  )
}

/**
 * Ações do Profissional de Referência sobre um Caso de uma Reunião AGENDADA (US 97, 99):
 * Alterar horário e Retirar da reunião (com aviso de cancelamento quando é o único Caso).
 */
export function AcoesDoCasoNaReuniaoAgendada({
  reuniao,
  caso,
  aoConcluir,
}: {
  reuniao: ReuniaoParaLeitura
  caso: CasoDaReuniao
  aoConcluir: (resultado: AlteracaoConcluida) => void
}) {
  if (!useReuniaoAlteravel(reuniao.reuniaoId)) return null

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DialogoHorarioDoCaso reuniao={reuniao} caso={caso} aoConcluir={aoConcluir} />
      <DialogoRetirarCaso reuniao={reuniao} caso={caso} aoConcluir={aoConcluir} />
    </div>
  )
}

/** Avisos de conflito com outra Reunião (US 91, 96–98): o serviço avisa sem recusar. */
export function AvisosDeConflitoDaAlteracao({ avisos }: { avisos: AvisoDeConflito[] }) {
  if (avisos.length === 0) return null
  return (
    <Alert className="border-warning-soft-foreground/30 bg-warning-soft text-warning-soft-foreground">
      <TriangleAlertIcon aria-hidden="true" />
      <AlertTitle>Atenção: conflito de horário com outra Reunião</AlertTitle>
      <AlertDescription className="text-warning-soft-foreground">
        <ul className="list-disc space-y-1 pl-5">
          {avisos.map((aviso, indice) => (
            <li key={`${aviso.tipo}-${indice}`}>{aviso.mensagem}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}

/** US 96: reagendar a Reunião para outra data mantendo os horários dos Casos no novo dia. */
function DialogoReagendar({
  reuniao,
  aoConcluir,
}: {
  reuniao: ReuniaoParaLeitura
  aoConcluir: (resultado: AlteracaoConcluida) => void
}) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setAberto(true)} className="h-auto min-h-9 bg-background whitespace-normal">
        <CalendarClockIcon aria-hidden="true" />
        Reagendar
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          {aberto && (
            <FormularioReagendar
              reuniao={reuniao}
              aoSalvar={(resultado) => {
                setAberto(false)
                aoConcluir(resultado)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function FormularioReagendar({
  reuniao,
  aoSalvar,
}: {
  reuniao: ReuniaoParaLeitura
  aoSalvar: (resultado: AlteracaoConcluida) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [opcoes] = useState(() => servico.reuniao.opcoesDeAlteracao(sessao, reuniao.reuniaoId))
  const [data, setData] = useState(reuniao.data)
  const [erro, setErro] = useState<Erro | null>(null)
  useFocoNoPrimeiroErro(erro, { data: 'reagendar-data' })

  if (!opcoes.ok) return <ErroDoServico erro={opcoes.erro} />
  const erroDaData = erro?.codigo === CODIGOS.CAMPOS_INVALIDOS ? erro.campos?.data : undefined

  function salvar(evento: React.FormEvent) {
    evento.preventDefault()
    const resultado = servico.reuniao.reagendar(sessao, { reuniaoId: reuniao.reuniaoId, data })
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    aoSalvar({
      mensagem: `Reunião reagendada para ${dataComDiaDaSemana(resultado.dados.data)}, mantendo os horários dos Casos.`,
      avisos: resultado.dados.avisos,
    })
  }

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <DialogHeader className="pr-8">
        <DialogTitle className="flex items-center gap-2 text-xl font-bold">
          <CalendarClockIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
          Reagendar reunião de matriciamento
        </DialogTitle>
        <DialogDescription className="text-foreground">
          Escolha a nova data. Os horários e durações dos Casos serão mantidos no novo dia.
        </DialogDescription>
      </DialogHeader>

      {erro && erro.codigo !== CODIGOS.CAMPOS_INVALIDOS && <MensagemDeErro mensagem={erro.mensagem} />}

      <div className="rounded-lg bg-muted p-3 text-sm">
        <p className="font-semibold">Data atual: {dataComDiaDaSemana(reuniao.data)}</p>
        <p className="text-muted-foreground">
          Horários mantidos: {reuniao.casos.map((c) => `${c.horario} às ${c.fim}`).join('; ')}.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reagendar-data" className="text-base font-semibold">
          <span>
            Nova data
            <Obrigatorio />
          </span>
        </Label>
        <Input
          id="reagendar-data"
          type="date"
          min={opcoes.dados.hoje}
          value={data}
          aria-required="true"
          aria-invalid={erroDaData ? true : undefined}
          aria-describedby={descritoPor(erroDaData && 'reagendar-data-erro')}
          onChange={(evento) => setData(evento.target.value)}
        />
        <ErroDoCampo id="reagendar-data-erro" mensagem={erroDaData} />
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Voltar
          </Button>
        </DialogClose>
        <Button type="submit">Salvar nova data</Button>
      </DialogFooter>
    </form>
  )
}

/** US 98: alterar a composição (Matriciadores ativos da Equipe) de uma Reunião AGENDADA. */
function DialogoComposicao({
  reuniao,
  aoConcluir,
}: {
  reuniao: ReuniaoParaLeitura
  aoConcluir: (resultado: AlteracaoConcluida) => void
}) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setAberto(true)} className="h-auto min-h-9 bg-background whitespace-normal">
        <UsersRoundIcon aria-hidden="true" />
        Alterar composição
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          {aberto && (
            <FormularioComposicao
              reuniao={reuniao}
              aoSalvar={(resultado) => {
                setAberto(false)
                aoConcluir(resultado)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function FormularioComposicao({
  reuniao,
  aoSalvar,
}: {
  reuniao: ReuniaoParaLeitura
  aoSalvar: (resultado: AlteracaoConcluida) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [opcoes] = useState(() => servico.reuniao.opcoesDeAlteracao(sessao, reuniao.reuniaoId))
  const [selecionados, setSelecionados] = useState<string[]>(() => reuniao.composicao.map((p) => p.contaId))
  const [erro, setErro] = useState<Erro | null>(null)
  const primeiro = opcoes.ok ? opcoes.dados.matriciadores[0]?.contaId : undefined
  useFocoNoPrimeiroErro(erro, { composicao: `composicao-${primeiro}` })

  if (!opcoes.ok) return <ErroDoServico erro={opcoes.erro} />
  const erroDaComposicao = erro?.codigo === CODIGOS.CAMPOS_INVALIDOS ? erro.campos?.composicao : undefined

  function alternar(contaId: string, marcado: boolean) {
    setSelecionados((atual) => (marcado ? [...atual, contaId] : atual.filter((id) => id !== contaId)))
  }

  function salvar(evento: React.FormEvent) {
    evento.preventDefault()
    const resultado = servico.reuniao.alterarComposicao(sessao, { reuniaoId: reuniao.reuniaoId, composicao: selecionados })
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    aoSalvar({
      mensagem: 'Composição da Reunião atualizada.',
      avisos: resultado.dados.avisos,
    })
  }

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <DialogHeader className="pr-8">
        <DialogTitle className="flex items-center gap-2 text-xl font-bold">
          <UsersRoundIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
          Alterar composição da Reunião
        </DialogTitle>
        <DialogDescription className="text-foreground">
          Selecione os Matriciadores da Equipe que participarão desta Reunião.
        </DialogDescription>
      </DialogHeader>

      {erro && erro.codigo !== CODIGOS.CAMPOS_INVALIDOS && <MensagemDeErro mensagem={erro.mensagem} />}

      <fieldset className="space-y-2" aria-describedby={descritoPor(erroDaComposicao && 'composicao-erro')}>
        <legend className="text-base font-semibold">
          Matriciadores da Equipe ({reuniao.equipe.nome})
          <Obrigatorio />
        </legend>
        <div className="space-y-2 rounded-lg border p-3">
          {opcoes.dados.matriciadores.map((pessoa) => {
            const id = `composicao-${pessoa.contaId}`
            const marcado = selecionados.includes(pessoa.contaId)
            return (
              <div key={pessoa.contaId} className="flex items-center gap-3">
                <Checkbox
                  id={id}
                  checked={marcado}
                  aria-invalid={erroDaComposicao ? true : undefined}
                  onCheckedChange={(valor) => alternar(pessoa.contaId, valor === true)}
                />
                <Label htmlFor={id} className="cursor-pointer font-normal">
                  <span className="font-semibold">{pessoa.nome}</span>
                  <span className="text-muted-foreground">({pessoa.categoriaProfissional})</span>
                </Label>
              </div>
            )
          })}
        </div>
        <ErroDoCampo id="composicao-erro" mensagem={erroDaComposicao} />
      </fieldset>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Voltar
          </Button>
        </DialogClose>
        <Button type="submit">Salvar composição</Button>
      </DialogFooter>
    </form>
  )
}

/** US 100: cancelar a Reunião agendada com confirmação; todos os Casos voltam a EM_ANALISE. */
function DialogoCancelarReuniao({
  reuniao,
  aoConcluir,
}: {
  reuniao: ReuniaoParaLeitura
  aoConcluir: (resultado: AlteracaoConcluida) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aberto, setAberto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const cancelou = useRef(false)
  const total = reuniao.casos.length

  function confirmar() {
    const resultado = servico.reuniao.cancelar(sessao, reuniao.reuniaoId)
    if (!resultado.ok) {
      setErro(resultado.erro.mensagem)
      return
    }
    cancelou.current = true
    setErro(null)
    setAberto(false)
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setErro(null)
          setAberto(true)
        }}
        className="h-auto min-h-9 border-destructive/40 bg-background whitespace-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
      >
        <CalendarX2Icon aria-hidden="true" />
        Cancelar reunião
      </Button>
      <AlertDialog open={aberto} onOpenChange={setAberto}>
        <AlertDialogContent
          onCloseAutoFocus={(evento) => {
            if (!cancelou.current) return
            evento.preventDefault()
            cancelou.current = false
            aoConcluir({
              mensagem: 'Reunião cancelada. Todos os Casos voltaram para Em análise.',
              focar: 'reuniao',
            })
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar reunião de matriciamento?</AlertDialogTitle>
            <AlertDialogDescription>
              A Reunião de {dataComDiaDaSemana(reuniao.data)} será cancelada e{' '}
              {total === 1 ? 'o Caso agendado voltará' : `todos os ${total} Casos agendados voltarão`} para Em análise.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {erro && <MensagemDeErro mensagem={erro} />}
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <Button type="button" className="bg-destructive text-primary-foreground hover:bg-destructive/90" onClick={confirmar}>
              Cancelar reunião
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

/** US 97: alterar horário ou duração de um Caso da Reunião AGENDADA. */
function DialogoHorarioDoCaso({
  reuniao,
  caso,
  aoConcluir,
}: {
  reuniao: ReuniaoParaLeitura
  caso: CasoDaReuniao
  aoConcluir: (resultado: AlteracaoConcluida) => void
}) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setAberto(true)} className="h-auto min-h-8 whitespace-normal">
        <ClockIcon aria-hidden="true" />
        Alterar horário<span className="sr-only"> do Caso {caso.usuarioSus}</span>
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
          {aberto && (
            <FormularioHorarioDoCaso
              reuniao={reuniao}
              caso={caso}
              aoSalvar={(resultado) => {
                setAberto(false)
                aoConcluir(resultado)
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function FormularioHorarioDoCaso({
  reuniao,
  caso,
  aoSalvar,
}: {
  reuniao: ReuniaoParaLeitura
  caso: CasoDaReuniao
  aoSalvar: (resultado: AlteracaoConcluida) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [horario, setHorario] = useState(caso.horario)
  const [duracao, setDuracao] = useState(String(caso.duracaoEmMinutos))
  const [erro, setErro] = useState<Erro | null>(null)
  useFocoNoPrimeiroErro(erro, { horario: 'alterar-horario-caso', duracaoEmMinutos: 'alterar-duracao-caso' })

  const erroDe = (campo: string) => (erro?.codigo === CODIGOS.CAMPOS_INVALIDOS ? erro.campos?.[campo] : undefined)
  const outros = reuniao.casos.filter((item) => item.casoId !== caso.casoId)

  function salvar(evento: React.FormEvent) {
    evento.preventDefault()
    const resultado = servico.reuniao.alterarHorarioDoCaso(sessao, {
      reuniaoId: reuniao.reuniaoId,
      casoId: caso.casoId,
      horario,
      duracaoEmMinutos: Number(duracao),
    })
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    const atualizado = resultado.dados.casos.find((item) => item.casoId === caso.casoId)
    aoSalvar({
      mensagem: atualizado
        ? `Horário do Caso ${caso.usuarioSus} alterado para ${atualizado.horario} às ${atualizado.fim} (${minutos(atualizado.duracaoEmMinutos)}).`
        : `Horário do Caso ${caso.usuarioSus} alterado.`,
      avisos: resultado.dados.avisos,
    })
  }

  return (
    <form onSubmit={salvar} noValidate className="space-y-4">
      <DialogHeader className="pr-8">
        <DialogTitle className="flex items-center gap-2 text-xl font-bold">
          <ClockIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
          Alterar horário do Caso
        </DialogTitle>
        <DialogDescription className="text-foreground">
          Caso {caso.usuarioSus} · {caso.ubs} · {caso.protocolo ?? '—'}
        </DialogDescription>
      </DialogHeader>

      {erro && erro.codigo !== CODIGOS.CAMPOS_INVALIDOS && <MensagemDeErro mensagem={erro.mensagem} />}

      <div className="rounded-lg bg-muted p-3 text-sm">
        <p className="font-semibold">
          {dataComDiaDaSemana(reuniao.data)} · início da Reunião às {reuniao.inicio}
        </p>
        {outros.length > 0 && (
          <p className="text-muted-foreground">
            Horários ocupados por outros Casos: {outros.map((c) => `${c.horario} às ${c.fim}`).join('; ')}.
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="alterar-horario-caso" className="text-base font-semibold">
            <span>
              Horário da discussão
              <Obrigatorio />
            </span>
          </Label>
          <Input
            id="alterar-horario-caso"
            type="time"
            value={horario}
            aria-required="true"
            aria-invalid={erroDe('horario') ? true : undefined}
            aria-describedby={descritoPor(erroDe('horario') && 'alterar-horario-caso-erro')}
            onChange={(evento) => setHorario(evento.target.value)}
          />
          <ErroDoCampo id="alterar-horario-caso-erro" mensagem={erroDe('horario')} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="alterar-duracao-caso" className="text-base font-semibold">
            <span>
              Duração (em minutos)
              <Obrigatorio />
            </span>
          </Label>
          <Input
            id="alterar-duracao-caso"
            type="number"
            min={1}
            max={240}
            value={duracao}
            aria-required="true"
            aria-invalid={erroDe('duracaoEmMinutos') ? true : undefined}
            aria-describedby={descritoPor(erroDe('duracaoEmMinutos') && 'alterar-duracao-caso-erro')}
            onChange={(evento) => setDuracao(evento.target.value)}
          />
          <ErroDoCampo id="alterar-duracao-caso-erro" mensagem={erroDe('duracaoEmMinutos')} />
        </div>
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Voltar
          </Button>
        </DialogClose>
        <Button type="submit">Salvar horário</Button>
      </DialogFooter>
    </form>
  )
}

/** US 99: retirar um Caso da Reunião AGENDADA; se for o único Caso, cancela a Reunião com confirmação. */
function DialogoRetirarCaso({
  reuniao,
  caso,
  aoConcluir,
}: {
  reuniao: ReuniaoParaLeitura
  caso: CasoDaReuniao
  aoConcluir: (resultado: AlteracaoConcluida) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aberto, setAberto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const retirou = useRef<{ cancelada: boolean } | null>(null)
  const unico = reuniao.casos.length === 1

  function confirmar() {
    const resultado = servico.reuniao.retirarCaso(sessao, { reuniaoId: reuniao.reuniaoId, casoId: caso.casoId })
    if (!resultado.ok) {
      setErro(resultado.erro.mensagem)
      return
    }
    retirou.current = { cancelada: resultado.dados.estado === 'CANCELADA' }
    setErro(null)
    setAberto(false)
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setErro(null)
          setAberto(true)
        }}
        className="h-auto min-h-8 border-destructive/40 whitespace-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
      >
        <UserMinusIcon aria-hidden="true" />
        Retirar da reunião<span className="sr-only"> o Caso {caso.usuarioSus}</span>
      </Button>
      <AlertDialog open={aberto} onOpenChange={setAberto}>
        <AlertDialogContent
          onCloseAutoFocus={(evento) => {
            if (!retirou.current) return
            evento.preventDefault()
            const { cancelada } = retirou.current
            retirou.current = null
            aoConcluir(
              cancelada
                ? {
                    mensagem: `Caso ${caso.usuarioSus} retirado e devolvido para Em análise. Como era o único Caso, a Reunião foi cancelada.`,
                    focar: 'reuniao',
                  }
                : {
                    mensagem: `Caso ${caso.usuarioSus} retirado da Reunião e devolvido para Em análise.`,
                    focar: 'pauta',
                  },
            )
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {unico ? 'Retirar o único Caso e cancelar a Reunião?' : 'Retirar o Caso da Reunião?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {unico
                ? `Este é o único Caso da Reunião. Ao retirá-lo, o Caso ${caso.usuarioSus} voltará para Em análise e a Reunião será cancelada.`
                : `O Caso ${caso.usuarioSus} sairá desta Reunião e voltará para Em análise. Os demais Casos permanecem agendados.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {erro && <MensagemDeErro mensagem={erro} />}
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <Button type="button" className="bg-destructive text-primary-foreground hover:bg-destructive/90" onClick={confirmar}>
              {unico ? 'Retirar Caso e cancelar reunião' : 'Retirar Caso'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
