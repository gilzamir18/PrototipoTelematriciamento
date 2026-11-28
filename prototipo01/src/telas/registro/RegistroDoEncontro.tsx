import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  CircleAlertIcon,
  ClipboardListIcon,
  LockIcon,
  SaveIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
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
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Erro } from '@/servico'
import type { RegistroParaLeitura, SecaoDoRegistro, SecoesDoRegistro } from '@/servico/registro/area'
import { MensagemDeErro } from '@/telas/organizacao/componentes'
import { DialogoPreencherPts } from '@/telas/pts/DialogoPreencherPts'
import { formatarHora, formatarInstante } from '@/telas/solicitacao/formato'
import { RegistroSoLeitura } from './RegistroSoLeitura'
import { SecaoDoFormulario } from './SecoesDoFormulario'

/**
 * "Registro do encontro e encaminhamentos (obrigatório)" de um Caso (págs. 24–28; US 112–122, 127,
 * 129): navegação entre as seis seções com a marcação das concluídas, "Salvar rascunho" com quem
 * alterou por último, e "Encerrar e registrar encontro" para a Equipe da Reunião, bloqueado com a
 * explicação enquanto faltar seção obrigatória. Para quem não edita, ou depois de encerrado o Caso,
 * mostra o Registro só para leitura.
 *
 * Serve à tela da Reunião (presencial), à tela do Caso da UBS e, depois, à sala.
 */
export function RegistroDoEncontro({
  casoId,
  aoEncerrar,
}: {
  casoId: string
  /** Depois de encerrar o Caso, com o aviso para anunciar. */
  aoEncerrar?: (aviso: string) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const navigate = useNavigate()
  const [, setVersao] = useState(0)
  const [avisoParaPts, setAvisoParaPts] = useState<string | null>(null)
  const resultado = servico.registro.registroDoCaso(sessao, casoId)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const registro = resultado.dados
  const idDoTitulo = `titulo-registro-${casoId}`

  return (
    <section aria-labelledby={idDoTitulo} data-lado="equipe" className="overflow-hidden rounded-2xl border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 bg-primary px-4 py-3 text-primary-foreground sm:px-6">
        <h2 id={idDoTitulo} tabIndex={-1} className="flex items-center gap-2 text-xl font-bold outline-none">
          <ClipboardListIcon aria-hidden="true" className="size-6 shrink-0" />
          Registro do encontro e encaminhamentos (obrigatório)
        </h2>
        {registro && <p className="font-medium">{registro.editavel ? 'Caso em discussão' : `Caso ${registro.rotuloDaSituacao.toLowerCase()}`}</p>}
      </header>
      {!registro ? (
        <p className="p-4 sm:p-6">A discussão deste Caso ainda não foi aberta na Reunião.</p>
      ) : registro.editavel ? (
        <Formulario
          registro={registro}
          aoSalvar={() => setVersao((v) => v + 1)}
          aoEncerrar={(aviso, construirPts) => {
            if (construirPts) setAvisoParaPts(aviso)
            else aoEncerrar?.(aviso)
          }}
        />
      ) : (
        <div className="space-y-4 p-4 sm:p-6">
          <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2">
            <LockIcon aria-hidden="true" className="size-4 shrink-0" />
            {registro.situacaoDoCaso === 'ENCERRADO'
              ? 'O Caso foi encerrado na Reunião: o Registro do encontro é só para leitura.'
              : 'Só os participantes do Caso preenchem o Registro do encontro: aqui ele é só para leitura.'}
          </p>
          <UltimaAlteracao registro={registro} />
          <RegistroSoLeitura secoes={registro.secoes} situacao={registro.situacaoDasSecoes} />
        </div>
      )}
      {avisoParaPts !== null && (
        <DialogoPreencherPts
          aoPreencherAgora={() => {
            setAvisoParaPts(null)
            navigate(`/pts/${casoId}`)
          }}
          aoPreencherDepois={() => {
            const aviso = avisoParaPts
            setAvisoParaPts(null)
            aoEncerrar?.(aviso)
          }}
        />
      )}
    </section>
  )
}

function UltimaAlteracao({ registro }: { registro: RegistroParaLeitura }) {
  if (!registro.ultimaAlteracao) return <p className="text-sm text-muted-foreground">Ninguém salvou o Registro ainda.</p>
  return (
    <p className="text-sm text-muted-foreground">
      Última alteração: {registro.ultimaAlteracao.por}, em {formatarInstante(registro.ultimaAlteracao.em)}
    </p>
  )
}

type Retorno =
  | { tipo: 'salvo'; em: string }
  | { tipo: 'invalido'; mensagem: string; campos: Record<string, string> }
  | { tipo: 'incompleto'; campos: Record<string, string> }

function Formulario({
  registro,
  aoSalvar,
  aoEncerrar,
}: {
  registro: RegistroParaLeitura
  aoSalvar: () => void
  aoEncerrar: (aviso: string, construirPts: boolean) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [valores, setValores] = useState<SecoesDoRegistro>(registro.secoes)
  const [sujo, setSujo] = useState(false)
  const [ativa, setAtiva] = useState(0)
  const [retorno, setRetorno] = useState<Retorno | null>(null)
  const [erroGrave, setErroGrave] = useState<Erro | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const resumo = useRef<HTMLDivElement>(null)
  const secoes = registro.situacaoDasSecoes
  const secao = secoes[ativa]
  const ultima = ativa === secoes.length - 1
  const erros = retorno?.tipo === 'invalido' ? retorno.campos : {}

  function mudar<S extends SecaoDoRegistro>(nome: S, dados: Partial<SecoesDoRegistro[S]>) {
    setValores((atuais) => ({ ...atuais, [nome]: { ...atuais[nome], ...dados } }))
    setSujo(true)
  }

  function irPara(posicao: number) {
    setAtiva(posicao)
    requestAnimationFrame(() => document.getElementById('titulo-secao-do-registro')?.focus())
  }

  function focarResumo() {
    requestAnimationFrame(() => resumo.current?.focus())
  }

  /** Grava o rascunho; devolve `true` se gravou. */
  function salvar(): boolean {
    const salvo = servico.registro.salvarRascunho(sessao, { casoId: registro.casoId, secoes: valores })
    if (salvo.ok) {
      setSujo(false)
      setRetorno({ tipo: 'salvo', em: salvo.dados.ultimaAlteracao?.em ?? new Date().toISOString() })
      aoSalvar()
      return true
    }
    if (salvo.erro.campos) {
      const campos = salvo.erro.campos
      setRetorno({ tipo: 'invalido', mensagem: salvo.erro.mensagem, campos })
      const primeira = secoes.findIndex((item) => Object.keys(campos).some((chave) => chave.startsWith(`${item.secao}.`)))
      if (primeira >= 0) setAtiva(primeira)
      focarResumo()
    } else {
      setErroGrave(salvo.erro)
      aoSalvar()
    }
    return false
  }

  function avancar() {
    if (salvar()) irPara(ativa + 1)
  }

  function tentarEncerrar() {
    if (sujo && !salvar()) return
    const atual = servico.registro.registroDoCaso(sessao, registro.casoId)
    if (atual.ok && atual.dados?.encerrar.disponivel) {
      setConfirmar(true)
      return
    }
    setRetorno({ tipo: 'incompleto', campos: atual.ok && atual.dados ? atual.dados.pendencias : {} })
    focarResumo()
  }

  if (erroGrave) return <ErroDoServico erro={erroGrave} />
  const bloqueado = !registro.encerrar.disponivel && !sujo
  const pendentes = secoes
    .filter((item) => Object.keys(item.pendencias).length > 0)
    .map((item) => item.titulo)
    .join(', ')

  return (
    <form noValidate onSubmit={(evento) => evento.preventDefault()} className="space-y-4 p-4 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Seções do Registro do encontro" className="min-w-0 self-start rounded-xl bg-muted p-3">
          <p className="px-2 pb-2 font-bold">Registro do matriciamento</p>
          <ol className="space-y-1">
            {secoes.map((item, posicao) => (
              <li key={item.secao}>
                <button
                  type="button"
                  aria-current={posicao === ativa ? 'step' : undefined}
                  onClick={() => irPara(posicao)}
                  className="flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left hover:bg-background aria-[current=step]:bg-accent aria-[current=step]:font-semibold aria-[current=step]:text-accent-foreground"
                >
                  {item.concluida ? (
                    <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success-soft-foreground" />
                  ) : (
                    <span aria-hidden="true" className="mt-0.5 size-5 shrink-0 rounded-full border-2" />
                  )}
                  <span>
                    {item.titulo}
                    {item.concluida && <span className="sr-only"> (concluída)</span>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 space-y-4">
          <h3 id="titulo-secao-do-registro" tabIndex={-1} className="flex flex-wrap items-center gap-2 text-xl font-bold text-primary outline-none">
            {secao.titulo}
            <span className="rounded-full bg-accent px-2 py-0.5 text-sm font-semibold text-accent-foreground">
              {secao.obrigatoria ? '(obrigatório)' : '(não obrigatório)'}
            </span>
          </h3>

          <div ref={resumo} tabIndex={-1} className="outline-none">
            {retorno?.tipo === 'invalido' && (
              <Alert variant="destructive">
                <CircleAlertIcon aria-hidden="true" />
                <AlertTitle>{retorno.mensagem} O rascunho não foi salvo.</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-4">
                    {Object.entries(retorno.campos).map(([campo, mensagem]) => (
                      <li key={campo}>{mensagem}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
            {retorno?.tipo === 'incompleto' && (
              <Alert variant="destructive">
                <CircleAlertIcon aria-hidden="true" />
                <AlertTitle>Para encerrar o Caso, preencha:</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-4">
                    {Object.entries(retorno.campos).map(([campo, mensagem]) => (
                      <li key={campo}>{mensagem}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
          </div>

          <SecaoDoFormulario
            secao={secao.secao}
            valores={valores}
            erros={erros}
            dataDaReuniao={registro.dataDaReuniao}
            limites={registro.limites}
            mudar={mudar}
          />

          {ultima && (
            <div className="space-y-2 rounded-xl bg-accent p-4 text-accent-foreground">
              <p className="flex items-start gap-2 font-medium">
                <LockIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
                Para encerrar o Caso, é necessário preencher o Registro do encontro e encaminhamentos.
              </p>
              <p id="explicacao-encerrar" className="text-sm">
                {sujo
                  ? 'Há alterações não salvas: salve o rascunho para conferir o Registro.'
                  : pendentes
                    ? `Para encerrar o Caso, preencha as seções obrigatórias do Registro do encontro: ${pendentes}.`
                    : 'As seções obrigatórias estão completas: a Equipe da Reunião já pode encerrar o Caso.'}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t pt-4">
        <UltimaAlteracao registro={registro} />
        <p role="status" className={retorno?.tipo === 'salvo' ? 'text-sm font-medium text-success-soft-foreground' : 'sr-only'}>
          {retorno?.tipo === 'salvo' && `Rascunho salvo às ${formatarHora(retorno.em)}.`}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {ativa > 0 ? (
          <Button type="button" variant="outline" size="lg" onClick={() => irPara(ativa - 1)}>
            <ArrowLeftIcon aria-hidden="true" />
            Voltar
          </Button>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" size="lg" onClick={() => salvar()}>
            <SaveIcon aria-hidden="true" />
            Salvar rascunho
          </Button>
          {!ultima ? (
            <Button type="button" size="lg" onClick={avancar}>
              Avançar
              <ArrowRightIcon aria-hidden="true" />
            </Button>
          ) : (
            registro.daEquipeDaReuniao && (
              <Button
                type="button"
                size="lg"
                aria-disabled={bloqueado || undefined}
                aria-describedby="explicacao-encerrar"
                className="aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-input aria-disabled:bg-muted aria-disabled:text-muted-foreground"
                onClick={() => (bloqueado ? focarResumo() : tentarEncerrar())}
              >
                <CheckIcon aria-hidden="true" />
                Encerrar e registrar encontro
              </Button>
            )
          )}
        </div>
      </div>

      {confirmar && (
        <ConfirmarEncerramento
          registro={registro}
          aoCancelar={() => setConfirmar(false)}
          aoEncerrar={(aviso, construirPts) => {
            setConfirmar(false)
            aoSalvar()
            aoEncerrar(aviso, construirPts)
          }}
        />
      )}
    </form>
  )
}

function ConfirmarEncerramento({
  registro,
  aoCancelar,
  aoEncerrar,
}: {
  registro: RegistroParaLeitura
  aoCancelar: () => void
  aoEncerrar: (aviso: string, construirPts: boolean) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aberto, setAberto] = useState(true)
  const [erro, setErro] = useState<Erro | null>(null)
  const encerrou = useRef(false)
  return (
    <AlertDialog open={aberto} onOpenChange={setAberto}>
      <AlertDialogContent
        onCloseAutoFocus={(evento) => {
          // Depois de encerrar, o formulário some: quem chama relê a tela e cuida do foco.
          if (!encerrou.current) return aoCancelar()
          evento.preventDefault()
          aoEncerrar(
            'Caso encerrado. Ele agora está Em acompanhamento, e o Registro do encontro é só para leitura.',
            registro.secoes.encerramento.construirPts === 'SIM',
          )
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Encerrar o Caso?</AlertDialogTitle>
          <AlertDialogDescription>
            O Caso passa a Em acompanhamento, o horário real de fim da discussão é registrado e o Registro do encontro fica só
            para leitura. Os participantes da UBS deixam a discussão.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {erro && <MensagemDeErro mensagem={erro.mensagem} />}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <Button
            onClick={() => {
              const resultado = servico.reuniao.encerrarCaso(sessao, { reuniaoId: registro.reuniaoId, casoId: registro.casoId })
              if (!resultado.ok) return setErro(resultado.erro)
              encerrou.current = true
              setAberto(false)
            }}
          >
            Encerrar Caso
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
