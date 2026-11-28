import {
  CalendarCheckIcon,
  CalendarDaysIcon,
  CalendarPlusIcon,
  CircleAlertIcon,
  ClipboardListIcon,
  ClockIcon,
  HospitalIcon,
  LaptopIcon,
  MessageSquareTextIcon,
  TriangleAlertIcon,
  UserRoundIcon,
  UsersRoundIcon,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { CODIGOS, type Erro } from '@/servico'
import type { CasoDaEquipe } from '@/servico/analise/area'
import type { Modalidade, ReuniaoAgendada, ReuniaoParaLeitura } from '@/servico/reuniao/area'
import { COR_DO_RISCO } from '@/telas/caso/CabecalhoDoCaso'
import { useFocoNoPrimeiroErro } from '@/telas/organizacao/formulario'
import { descritoPor, ErroDoCampo, Obrigatorio, TextoComContador } from '@/telas/solicitacao/campos'
import { RISCOS, rotuloDe } from '@/telas/solicitacao/rotulos'
import { dataComDiaDaSemana, minutos, ROTULO_DA_MODALIDADE } from './formato'

/**
 * "Agendar reunião de matriciamento" (págs. 19–20; US 83–95): o botão do bloco "Ações" e o modal
 * que cria uma nova Reunião com o Caso ou o inclui numa Reunião AGENDADA da Equipe. O serviço
 * confere a data, o local, a composição e os horários, e avisa dos conflitos com outras Reuniões;
 * a tela só mostra o que ele responde. Ao fechar depois de agendar, `aoConcluir` faz a Gestão
 * reler o Caso, que vai para a aba "Em agendamento".
 */
export function DialogoAgendar({
  caso,
  rotulo,
  aoConcluir,
}: {
  caso: CasoDaEquipe
  rotulo: string
  aoConcluir: (aviso?: string) => void
}) {
  const [aberto, setAberto] = useState(false)
  const [agendada, setAgendada] = useState<{ reuniao: ReuniaoAgendada; forma: Forma } | null>(null)

  return (
    <>
      <Button type="button" className="h-auto min-h-10 w-full py-2 whitespace-normal" onClick={() => setAberto(true)}>
        <CalendarDaysIcon aria-hidden="true" />
        {rotulo}
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent
          className="max-h-[90svh] overflow-y-auto sm:max-w-5xl"
          onCloseAutoFocus={(evento) => {
            // Depois de agendar, o botão some do bloco "Ações": a tela relê o Caso e cuida do foco.
            if (!agendada) return
            evento.preventDefault()
            const data = dataComDiaDaSemana(agendada.reuniao.data)
            aoConcluir(
              agendada.forma === 'INCLUIR'
                ? `Caso incluído na Reunião de matriciamento de ${data}. O Caso agora está Em agendamento.`
                : `Reunião de matriciamento agendada para ${data}. O Caso agora está Em agendamento.`,
            )
          }}
        >
          {aberto &&
            (agendada ? (
              <Agendada {...agendada} casoId={caso.casoId} />
            ) : (
              <Formulario caso={caso} rotulo={rotulo} aoAgendar={(reuniao, forma) => setAgendada({ reuniao, forma })} />
            ))}
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Criar uma nova Reunião com o Caso ou incluí-lo numa Reunião AGENDADA da Equipe (US 83). */
type Forma = 'NOVA' | 'INCLUIR'

interface Valores {
  forma: Forma
  /** A Reunião AGENDADA escolhida para incluir o Caso. */
  reuniaoId: string | null
  modalidade: Modalidade | null
  local: string
  data: string
  inicio: string
  composicao: string[]
  /** `null` enquanto o horário do Caso acompanha o início da Reunião (ou, ao incluir, o fim previsto dela). */
  horario: string | null
  duracao: string
  equipeDaUbs: boolean
  usuario: boolean
  familia: boolean
  outrosMarcado: boolean
  outros: string
  objetivos: string
}

const MODALIDADES: readonly { valor: Modalidade; descricao: string; icone: LucideIcon }[] = [
  { valor: 'PRESENCIAL', descricao: 'Realização na UBS, no CAPS ou em outro espaço pactuado.', icone: UsersRoundIcon },
  { valor: 'REMOTO', descricao: 'Encontro síncrono por videoconferência na plataforma.', icone: LaptopIcon },
]

function Formulario({
  caso,
  rotulo,
  aoAgendar,
}: {
  caso: CasoDaEquipe
  rotulo: string
  aoAgendar: (reuniao: ReuniaoAgendada, forma: Forma) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [opcoes] = useState(() => servico.reuniao.opcoesDoAgendamento(sessao, caso.casoId))
  const [agendadas] = useState(() => {
    const resultado = servico.reuniao.reunioesParaIncluir(sessao, caso.casoId)
    return resultado.ok ? resultado.dados : []
  })
  const [valores, setValores] = useState<Valores>(() => ({
    forma: 'NOVA',
    reuniaoId: agendadas[0]?.reuniaoId ?? null,
    modalidade: 'REMOTO',
    local: '',
    data: '',
    inicio: '',
    composicao: [],
    horario: null,
    duracao: String(opcoes.ok ? opcoes.dados.duracaoPadraoEmMinutos : 60),
    equipeDaUbs: true,
    usuario: false,
    familia: false,
    outrosMarcado: false,
    outros: '',
    objetivos: '',
  }))
  const [erro, setErro] = useState<Erro | null>(null)
  const aviso = useRef<HTMLDivElement>(null)
  const primeiroMatriciador = opcoes.ok ? opcoes.dados.matriciadores[0]?.contaId : undefined
  useFocoNoPrimeiroErro(erro, {
    reuniaoId: `agendar-reuniao-${valores.reuniaoId}`,
    modalidade: 'agendar-modalidade-PRESENCIAL',
    local: 'agendar-local',
    data: 'agendar-data',
    inicio: 'agendar-inicio',
    composicao: `agendar-composicao-${primeiroMatriciador}`,
    'caso.horario': 'agendar-horario',
    'caso.duracaoEmMinutos': 'agendar-duracao',
    'caso.participantes.outros': 'agendar-outros',
    'caso.objetivos': 'agendar-objetivos',
  })

  if (!opcoes.ok) return <ErroDoServico erro={opcoes.erro} />
  const { matriciadores, hoje } = opcoes.dados

  const mudar = <C extends keyof Valores>(campo: C, valor: Valores[C]) => setValores((atual) => ({ ...atual, [campo]: valor }))
  const erroDe = (campo: string) => (erro?.codigo === CODIGOS.CAMPOS_INVALIDOS ? erro.campos?.[campo] : undefined)
  const incluir = valores.forma === 'INCLUIR'
  const escolhida = agendadas.find((reuniao) => reuniao.reuniaoId === valores.reuniaoId)
  const horario = valores.horario ?? (incluir ? (escolhida?.fimPrevisto ?? '') : valores.inicio)

  function confirmar() {
    const doCaso = {
      horario,
      duracaoEmMinutos: Number(valores.duracao),
      participantes: {
        equipeDaUbs: valores.equipeDaUbs,
        usuario: valores.usuario,
        familia: valores.familia,
        outros: valores.outrosMarcado ? valores.outros : null,
      },
      objetivos: valores.objetivos,
    }
    const resultado = incluir
      ? servico.reuniao.incluirCasoNaReuniao(sessao, { casoId: caso.casoId, reuniaoId: valores.reuniaoId ?? '', caso: doCaso })
      : servico.reuniao.agendarNovaReuniao(sessao, {
          casoId: caso.casoId,
          modalidade: valores.modalidade,
          local: valores.local,
          data: valores.data,
          inicio: valores.inicio,
          composicao: valores.composicao,
          caso: doCaso,
        })
    if (resultado.ok) return aoAgendar(resultado.dados, valores.forma)
    setErro(resultado.erro)
    if (resultado.erro.codigo !== CODIGOS.CAMPOS_INVALIDOS) requestAnimationFrame(() => aviso.current?.focus())
  }

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle className="flex items-center gap-2 text-2xl font-bold">
          <CalendarDaysIcon aria-hidden="true" className="size-7 shrink-0 text-primary" />
          {rotulo}
        </DialogTitle>
        <DialogDescription className="text-base text-foreground">
          Defina os detalhes do encontro de matriciamento e a composição da equipe matriciadora.
        </DialogDescription>
      </DialogHeader>

      <ResumoDoCaso caso={caso} />

      <div ref={aviso} tabIndex={-1} className="outline-none empty:hidden">
        {erro && (
          <Alert variant="destructive" role="alert">
            <CircleAlertIcon aria-hidden="true" />
            <AlertTitle>{erro.mensagem}</AlertTitle>
            {erro.campos && (
              <AlertDescription>
                <ul className="list-disc pl-4">
                  {Object.entries(erro.campos).map(([campo, mensagem]) => (
                    <li key={campo}>{mensagem}</li>
                  ))}
                </ul>
              </AlertDescription>
            )}
          </Alert>
        )}
      </div>

      <form
        noValidate
        className="grid gap-4 md:grid-cols-2"
        onSubmit={(evento) => {
          evento.preventDefault()
          confirmar()
        }}
      >
        {agendadas.length > 0 && (
          <div className="md:col-span-2">
            <EscolhaDaForma forma={valores.forma} aoMudar={(forma) => mudar('forma', forma)} />
          </div>
        )}
        <div className="min-w-0 space-y-4">
          {incluir ? (
            <ReunioesAgendadas
              reunioes={agendadas}
              reuniaoId={valores.reuniaoId}
              erro={erroDe('reuniaoId')}
              aoEscolher={(reuniaoId) => mudar('reuniaoId', reuniaoId)}
            />
          ) : (
            <>
              <Cartao titulo="Modalidade do encontro" icone={CalendarCheckIcon} obrigatorio id="agendar-modalidade">
                <RadioGroup
                  value={valores.modalidade ?? ''}
                  onValueChange={(valor) => mudar('modalidade', valor as Modalidade)}
                  aria-labelledby="agendar-modalidade-titulo"
                  aria-required
                  aria-invalid={erroDe('modalidade') ? true : undefined}
                  aria-describedby={descritoPor(erroDe('modalidade') && 'agendar-modalidade-erro')}
                  className="gap-2"
                >
                  {MODALIDADES.map(({ valor, descricao, icone: Icone }) => (
                    <label
                      key={valor}
                      htmlFor={`agendar-modalidade-${valor}`}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 has-data-checked:border-primary has-data-checked:bg-accent"
                    >
                      <RadioGroupItem
                        id={`agendar-modalidade-${valor}`}
                        value={valor}
                        aria-labelledby={`agendar-modalidade-${valor}-nome`}
                        aria-describedby={`agendar-modalidade-${valor}-descricao`}
                      />
                      <Icone aria-hidden="true" className="size-7 shrink-0 text-primary" />
                      <span className="min-w-0">
                        <span id={`agendar-modalidade-${valor}-nome`} className="block font-bold">
                          {ROTULO_DA_MODALIDADE[valor]}
                        </span>
                        <span id={`agendar-modalidade-${valor}-descricao`} className="block text-sm">
                          {descricao}
                        </span>
                      </span>
                    </label>
                  ))}
                </RadioGroup>
                <ErroDoCampo id="agendar-modalidade-erro" mensagem={erroDe('modalidade')} />
                {valores.modalidade === 'PRESENCIAL' ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="agendar-local">
                      <span>
                        Local do encontro
                        <Obrigatorio />
                      </span>
                    </Label>
                    <Input
                      id="agendar-local"
                      value={valores.local}
                      maxLength={200}
                      placeholder="Ex.: sala de reuniões da UBS"
                      aria-required
                      aria-invalid={erroDe('local') ? true : undefined}
                      aria-describedby={descritoPor(erroDe('local') && 'agendar-local-erro')}
                      onChange={(evento) => mudar('local', evento.target.value)}
                    />
                    <ErroDoCampo id="agendar-local-erro" mensagem={erroDe('local')} />
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Local: sala virtual da plataforma.</p>
                )}
              </Cartao>

              <Cartao titulo="Data e horário" icone={CalendarDaysIcon} obrigatorio id="agendar-quando">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Campo id="agendar-data" rotulo="Data" erro={erroDe('data')}>
                    <Input
                      id="agendar-data"
                      type="date"
                      min={hoje}
                      value={valores.data}
                      aria-required
                      aria-invalid={erroDe('data') ? true : undefined}
                      aria-describedby={descritoPor(erroDe('data') && 'agendar-data-erro')}
                      onChange={(evento) => mudar('data', evento.target.value)}
                    />
                  </Campo>
                  <Campo id="agendar-inicio" rotulo="Início da reunião" erro={erroDe('inicio')}>
                    <Input
                      id="agendar-inicio"
                      type="time"
                      value={valores.inicio}
                      aria-required
                      aria-invalid={erroDe('inicio') ? true : undefined}
                      aria-describedby={descritoPor(erroDe('inicio') && 'agendar-inicio-erro')}
                      onChange={(evento) => mudar('inicio', evento.target.value)}
                    />
                  </Campo>
                </div>
              </Cartao>
            </>
          )}

          <Cartao
            titulo="Horário do Caso"
            icone={ClockIcon}
            obrigatorio
            id="agendar-horario-do-caso"
            descricao="Quando a discussão deste Caso começa e quanto dura, para a UBS saber quando entrar."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo id="agendar-horario" rotulo="Horário da discussão" erro={erroDe('caso.horario')}>
                <Input
                  id="agendar-horario"
                  type="time"
                  value={horario}
                  aria-required
                  aria-invalid={erroDe('caso.horario') ? true : undefined}
                  aria-describedby={descritoPor('agendar-horario-ajuda', erroDe('caso.horario') && 'agendar-horario-erro')}
                  onChange={(evento) => mudar('horario', evento.target.value)}
                />
                <p id="agendar-horario-ajuda" className="text-sm text-muted-foreground">
                  {incluir
                    ? 'Não pode ser antes do início da reunião nem cruzar o horário de outro Caso dela.'
                    : 'Não pode ser antes do início da reunião.'}
                </p>
              </Campo>
              <Campo id="agendar-duracao" rotulo="Duração (minutos)" erro={erroDe('caso.duracaoEmMinutos')}>
                <Input
                  id="agendar-duracao"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={5}
                  value={valores.duracao}
                  aria-required
                  aria-invalid={erroDe('caso.duracaoEmMinutos') ? true : undefined}
                  aria-describedby={descritoPor(erroDe('caso.duracaoEmMinutos') && 'agendar-duracao-erro')}
                  onChange={(evento) => mudar('duracao', evento.target.value)}
                />
              </Campo>
            </div>
          </Cartao>
        </div>

        <div className="min-w-0 space-y-4">
          {!incluir && (
            <Cartao
              titulo="Composição da equipe matriciadora"
              icone={UsersRoundIcon}
              obrigatorio
              id="agendar-composicao"
              descricao="Selecione os profissionais do CAPS que participarão do encontro."
            >
              <div
                role="group"
                aria-labelledby="agendar-composicao-titulo"
                aria-describedby={descritoPor('agendar-composicao-descricao', erroDe('composicao') && 'agendar-composicao-erro')}
                className="space-y-2"
              >
                {matriciadores.length === 0 && (
                  <p className="text-sm">A Equipe ainda não tem Matriciadores. Cadastre-os em "Equipe de matriciamento".</p>
                )}
                {matriciadores.map((matriciador) => {
                  const id = `agendar-composicao-${matriciador.contaId}`
                  return (
                    <div key={matriciador.contaId} className="flex items-center gap-2">
                      <Checkbox
                        id={id}
                        checked={valores.composicao.includes(matriciador.contaId)}
                        aria-invalid={erroDe('composicao') ? true : undefined}
                        onCheckedChange={(marcar) =>
                          mudar(
                            'composicao',
                            marcar === true
                              ? [...valores.composicao, matriciador.contaId]
                              : valores.composicao.filter((contaId) => contaId !== matriciador.contaId),
                          )
                        }
                      />
                      <Label htmlFor={id} className="text-base font-normal">
                        <span>
                          <span className="font-semibold">{matriciador.categoriaProfissional}</span> – {matriciador.nome}
                        </span>
                      </Label>
                    </div>
                  )
                })}
              </div>
              <ErroDoCampo id="agendar-composicao-erro" mensagem={erroDe('composicao')} />
            </Cartao>
          )}

          <Cartao
            titulo="Participantes do encontro"
            icone={UsersRoundIcon}
            id="agendar-participantes"
            descricao="Defina os demais participantes da discussão deste Caso."
          >
            <div role="group" aria-labelledby="agendar-participantes-titulo" className="space-y-2">
              <Marcar id="agendar-equipe-da-ubs" marcado={valores.equipeDaUbs} aoMudar={(v) => mudar('equipeDaUbs', v)}>
                Equipe da UBS (solicitante)
              </Marcar>
              <Marcar id="agendar-usuario" marcado={valores.usuario} aoMudar={(v) => mudar('usuario', v)}>
                Usuário(a)
              </Marcar>
              <Marcar id="agendar-familia" marcado={valores.familia} aoMudar={(v) => mudar('familia', v)}>
                Família/responsável
              </Marcar>
              <div className="flex flex-wrap items-center gap-2">
                <Marcar id="agendar-outros-marcado" marcado={valores.outrosMarcado} aoMudar={(v) => mudar('outrosMarcado', v)}>
                  Outros (especificar)
                </Marcar>
                <Input
                  id="agendar-outros"
                  aria-label="Outros participantes"
                  value={valores.outros}
                  maxLength={200}
                  disabled={!valores.outrosMarcado}
                  placeholder="Ex.: NASF, Residência, Gestão"
                  className="min-w-0 flex-1 basis-48"
                  aria-invalid={erroDe('caso.participantes.outros') ? true : undefined}
                  aria-describedby={descritoPor(erroDe('caso.participantes.outros') && 'agendar-outros-erro')}
                  onChange={(evento) => mudar('outros', evento.target.value)}
                />
              </div>
              <ErroDoCampo id="agendar-outros-erro" mensagem={erroDe('caso.participantes.outros')} />
            </div>
          </Cartao>

          <div className="rounded-xl border p-4">
            <TextoComContador
              id="agendar-objetivos"
              rotulo="Objetivos do encontro"
              obrigatorio
              limite={500}
              valor={valores.objetivos}
              erro={erroDe('caso.objetivos')}
              placeholder="Descreva os principais objetivos da reunião de matriciamento (ex.: discutir o caso, revisão do PTS, definição de condutas)."
              aoMudar={(valor) => mudar('objetivos', valor)}
            />
          </div>
        </div>

        <DialogFooter className="gap-3 md:col-span-2 sm:justify-between">
          <DialogClose asChild>
            <Button type="button" variant="outline" size="lg">
              Cancelar
            </Button>
          </DialogClose>
          <Button type="submit" size="lg">
            <CalendarCheckIcon aria-hidden="true" />
            {incluir ? 'Incluir na reunião' : 'Confirmar agendamento'}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

const FORMAS: readonly { valor: Forma; rotulo: string; descricao: string; icone: LucideIcon }[] = [
  { valor: 'NOVA', rotulo: 'Nova reunião', descricao: 'Criar um novo encontro com este Caso.', icone: CalendarPlusIcon },
  {
    valor: 'INCLUIR',
    rotulo: 'Incluir em reunião agendada',
    descricao: 'Aproveitar um encontro já agendado da Equipe, num horário só deste Caso.',
    icone: CalendarCheckIcon,
  },
]

/** Nova Reunião ou inclusão numa Reunião AGENDADA da Equipe (US 83). */
function EscolhaDaForma({ forma, aoMudar }: { forma: Forma; aoMudar: (forma: Forma) => void }) {
  return (
    <section aria-labelledby="agendar-forma-titulo" className="min-w-0 space-y-3 rounded-xl border p-4">
      <h3 id="agendar-forma-titulo" className="text-lg font-bold">
        Como agendar
      </h3>
      <RadioGroup
        value={forma}
        onValueChange={(valor) => aoMudar(valor as Forma)}
        aria-labelledby="agendar-forma-titulo"
        className="grid gap-2 sm:grid-cols-2"
      >
        {FORMAS.map(({ valor, rotulo, descricao, icone: Icone }) => (
          <label
            key={valor}
            htmlFor={`agendar-forma-${valor}`}
            className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 has-data-checked:border-primary has-data-checked:bg-accent"
          >
            <RadioGroupItem
              id={`agendar-forma-${valor}`}
              value={valor}
              aria-labelledby={`agendar-forma-${valor}-nome`}
              aria-describedby={`agendar-forma-${valor}-descricao`}
            />
            <Icone aria-hidden="true" className="size-7 shrink-0 text-primary" />
            <span className="min-w-0">
              <span id={`agendar-forma-${valor}-nome`} className="block font-bold">
                {rotulo}
              </span>
              <span id={`agendar-forma-${valor}-descricao`} className="block text-sm">
                {descricao}
              </span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </section>
  )
}

/** As Reuniões AGENDADAS da Equipe, com os horários já ocupados, para escolher onde incluir o Caso. */
function ReunioesAgendadas({
  reunioes,
  reuniaoId,
  erro,
  aoEscolher,
}: {
  reunioes: ReuniaoParaLeitura[]
  reuniaoId: string | null
  erro?: string
  aoEscolher: (reuniaoId: string) => void
}) {
  return (
    <Cartao
      titulo="Reunião agendada"
      icone={CalendarCheckIcon}
      obrigatorio
      id="agendar-reuniao"
      descricao="O Caso entra com a data, a modalidade, o local e a composição da reunião escolhida."
    >
      <RadioGroup
        value={reuniaoId ?? ''}
        onValueChange={aoEscolher}
        aria-labelledby="agendar-reuniao-titulo"
        aria-describedby={descritoPor('agendar-reuniao-descricao', erro && 'agendar-reuniao-erro')}
        aria-required
        aria-invalid={erro ? true : undefined}
        className="gap-2"
      >
        {reunioes.map((reuniao) => {
          const id = `agendar-reuniao-${reuniao.reuniaoId}`
          return (
            <label
              key={reuniao.reuniaoId}
              htmlFor={id}
              className="flex cursor-pointer items-start gap-3 rounded-xl border p-3 has-data-checked:border-primary has-data-checked:bg-accent"
            >
              <RadioGroupItem id={id} value={reuniao.reuniaoId} aria-labelledby={`${id}-nome`} aria-describedby={`${id}-detalhes`} className="mt-1" />
              <span className="min-w-0">
                <span id={`${id}-nome`} className="block font-bold">
                  {dataComDiaDaSemana(reuniao.data)}, das {reuniao.inicio} às {reuniao.fimPrevisto}
                </span>
                <span id={`${id}-detalhes`} className="block text-sm">
                  {ROTULO_DA_MODALIDADE[reuniao.modalidade]}
                  {reuniao.local && ` – ${reuniao.local}`}. Composição: {reuniao.composicao.map((pessoa) => pessoa.nome).join(', ')}.{' '}
                  Horários ocupados: {reuniao.casos.map((caso) => `${caso.horario} às ${caso.fim}`).join('; ')}.
                </span>
              </span>
            </label>
          )
        })}
      </RadioGroup>
      <ErroDoCampo id="agendar-reuniao-erro" mensagem={erro} />
    </Cartao>
  )
}

/** Resumo do Caso no alto do modal (US 84): UBS de origem, Usuário(a), protocolo e risco. */
function ResumoDoCaso({ caso }: { caso: CasoDaEquipe }) {
  const usuario = caso.usuarioSus ? `${caso.usuarioSus.iniciais} (${caso.usuarioSus.idade} anos)` : '—'
  const risco = caso.classificacaoDeRisco
  return (
    <dl className="grid gap-3 rounded-xl bg-muted p-4 sm:grid-cols-2 lg:grid-cols-4">
      <ItemDoResumo icone={HospitalIcon} rotulo="UBS de origem" valor={caso.ubs.nome} />
      <ItemDoResumo icone={UserRoundIcon} rotulo="Usuário(a)" valor={usuario} />
      <ItemDoResumo icone={ClipboardListIcon} rotulo="Protocolo" valor={caso.protocolo ?? '—'} />
      <ItemDoResumo
        icone={TriangleAlertIcon}
        rotulo="Risco"
        valor={
          risco ? (
            <span className={`inline-block rounded-full px-3 py-0.5 font-semibold ${COR_DO_RISCO[risco]}`}>
              {rotuloDe(RISCOS, risco)}
            </span>
          ) : (
            '—'
          )
        }
      />
    </dl>
  )
}

function ItemDoResumo({ icone: Icone, rotulo, valor }: { icone: LucideIcon; rotulo: string; valor: ReactNode }) {
  return (
    <div className="relative min-w-0 pl-8">
      <dt className="text-sm font-semibold">
        <Icone aria-hidden="true" className="absolute top-0.5 left-0 size-6 text-primary" />
        {rotulo}
      </dt>
      <dd className="break-words">{valor}</dd>
    </div>
  )
}

function Cartao({
  titulo,
  icone: Icone,
  obrigatorio,
  id,
  descricao,
  children,
}: {
  titulo: string
  icone: LucideIcon
  obrigatorio?: boolean
  id: string
  descricao?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={`${id}-titulo`} className="min-w-0 space-y-3 rounded-xl border p-4">
      <div>
        <h3 id={`${id}-titulo`} className="flex items-center gap-2 text-lg font-bold">
          <Icone aria-hidden="true" className="size-6 shrink-0 text-primary" />
          <span>
            {titulo}
            {obrigatorio && <Obrigatorio />}
          </span>
        </h3>
        {descricao && (
          <p id={`${id}-descricao`} className="text-sm text-muted-foreground">
            {descricao}
          </p>
        )}
      </div>
      {children}
    </section>
  )
}

function Campo({ id, rotulo, erro, children }: { id: string; rotulo: string; erro?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        <span>
          {rotulo}
          <Obrigatorio />
        </span>
      </Label>
      {children}
      <ErroDoCampo id={`${id}-erro`} mensagem={erro} />
    </div>
  )
}

function Marcar({ id, marcado, aoMudar, children }: { id: string; marcado: boolean; aoMudar: (marcado: boolean) => void; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={marcado} onCheckedChange={(valor) => aoMudar(valor === true)} />
      <Label htmlFor={id} className="text-base font-normal">
        {children}
      </Label>
    </div>
  )
}

/** Confirmação depois de agendar: o que o serviço gravou, anunciado ao leitor de tela. */
function Agendada({ reuniao, forma, casoId }: { reuniao: ReuniaoAgendada; forma: Forma; casoId: string }) {
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => titulo.current?.focus(), [])
  const caso = reuniao.casos.find((item) => item.casoId === casoId)
  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle ref={titulo} tabIndex={-1} className="flex items-center gap-2 text-2xl font-bold outline-none">
          <CalendarCheckIcon aria-hidden="true" className="size-7 shrink-0 text-primary" />
          {forma === 'INCLUIR' ? 'Caso incluído na reunião de matriciamento' : 'Reunião de matriciamento agendada'}
        </DialogTitle>
        <DialogDescription className="text-base text-foreground">
          O Caso passou a "Em agendamento", e a UBS já vê o agendamento.
        </DialogDescription>
      </DialogHeader>
      <dl className="grid gap-2 rounded-xl bg-success-soft p-4 text-success-soft-foreground sm:grid-cols-2">
        <div>
          <dt className="font-semibold">Data</dt>
          <dd>{dataComDiaDaSemana(reuniao.data)}</dd>
        </div>
        <div>
          <dt className="font-semibold">Modalidade</dt>
          <dd>{ROTULO_DA_MODALIDADE[reuniao.modalidade]}</dd>
        </div>
        <div>
          <dt className="font-semibold">Início da reunião</dt>
          <dd>
            {reuniao.inicio} (fim previsto: {reuniao.fimPrevisto})
          </dd>
        </div>
        {caso && (
          <div>
            <dt className="font-semibold">Horário do Caso</dt>
            <dd>
              {caso.horario} às {caso.fim} ({minutos(caso.duracaoEmMinutos)})
            </dd>
          </div>
        )}
        {reuniao.local && (
          <div className="sm:col-span-2">
            <dt className="font-semibold">Local</dt>
            <dd>{reuniao.local}</dd>
          </div>
        )}
      </dl>
      {reuniao.avisos.length > 0 && (
        <Alert className="bg-warning-soft text-warning-soft-foreground">
          <TriangleAlertIcon aria-hidden="true" />
          <AlertTitle>Atenção: conflito de horário com outra reunião</AlertTitle>
          <AlertDescription className="text-warning-soft-foreground">
            <ul className="list-disc pl-4">
              {reuniao.avisos.map((aviso) => (
                <li key={aviso.mensagem}>{aviso.mensagem}</li>
              ))}
            </ul>
            <p>O agendamento foi mantido. Se precisar, combine outro horário com quem está ocupado.</p>
          </AlertDescription>
        </Alert>
      )}
      <p className="flex items-center gap-2 text-sm">
        <MessageSquareTextIcon aria-hidden="true" className="size-4 shrink-0" />A Reunião está na Agenda da Equipe.
      </p>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" size="lg">
            Fechar
          </Button>
        </DialogClose>
      </DialogFooter>
    </>
  )
}
