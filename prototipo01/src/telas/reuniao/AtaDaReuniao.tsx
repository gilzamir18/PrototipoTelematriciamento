import { CheckIcon, CircleAlertIcon, FileTextIcon, LockIcon, SaveIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Erro } from '@/servico'
import type { Disponibilidade } from '@/servico/reuniao/andamento'
import type { AtaParaLeitura } from '@/servico/reuniao/area'
import { ErroDoCampo, Obrigatorio, TextoComContador } from '@/telas/solicitacao/campos'
import { formatarHora, formatarInstante } from '@/telas/solicitacao/formato'
import { DialogoEncerrarReuniao } from './DialogoEncerrarReuniao'

/**
 * Ata da Reunião de matriciamento (US 23, 125, 126, 128, 129):
 * - exibe início e fim reais e as listas de Casos discutidos (com horários reais) e não discutidos
 *   gerados pelo sistema;
 * - em EM_ANDAMENTO para a Equipe da Reunião: presentes da Equipe (pelo menos 1), texto geral
 *   obrigatório (até 1.000 caracteres), "Salvar rascunho da Ata" com carimbo e "Encerrar reunião";
 * - depois de encerrada (REALIZADA) ou para o Coordenador da RAPS: só para leitura.
 */
export function AtaDaReuniao({
  reuniaoId,
  encerrar,
  aoSalvar,
  aoEncerrar,
}: {
  reuniaoId: string
  /** Disponibilidade de "Encerrar reunião", vinda do serviço (só na tela da Equipe). */
  encerrar?: Disponibilidade
  aoSalvar?: () => void
  aoEncerrar?: (aviso: string) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [, setVersao] = useState(0)
  const resultado = servico.reuniao.ataDaReuniao(sessao, reuniaoId)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const ata = resultado.dados
  if (!ata) return null

  const idDoTitulo = `titulo-ata-${reuniaoId}`

  return (
    <section aria-labelledby={idDoTitulo} data-lado="equipe" className="overflow-hidden rounded-2xl border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 bg-primary px-4 py-3 text-primary-foreground sm:px-6">
        <h2 id={idDoTitulo} tabIndex={-1} className="flex items-center gap-2 text-xl font-bold outline-none">
          <FileTextIcon aria-hidden="true" className="size-6 shrink-0" />
          Ata da Reunião
        </h2>
        <p className="font-medium">
          {ata.editavel
            ? 'Rascunho em edição'
            : ata.estadoDaReuniao === 'REALIZADA'
              ? 'Reunião encerrada · só para leitura'
              : 'Só para leitura'}
        </p>
      </header>

      <div className="space-y-5 p-4 sm:p-6">
        <ResumoGeradoPeloSistema ata={ata} />

        {ata.editavel ? (
          <FormularioDaAta
            ata={ata}
            encerrar={encerrar}
            aoSalvar={() => {
              setVersao((v) => v + 1)
              aoSalvar?.()
            }}
            aoEncerrar={(aviso) => {
              setVersao((v) => v + 1)
              aoEncerrar?.(aviso)
            }}
          />
        ) : (
          <AtaSoLeitura ata={ata} />
        )}
      </div>
    </section>
  )
}

function ResumoGeradoPeloSistema({ ata }: { ata: AtaParaLeitura }) {
  return (
    <section aria-labelledby={`resumo-sistema-${ata.reuniaoId}`} className="space-y-4 rounded-xl bg-muted p-4">
      <div className="space-y-1">
        <h3 id={`resumo-sistema-${ata.reuniaoId}`} className="text-lg font-bold">
          Dados registrados pelo sistema
        </h3>
        <p className="text-sm text-muted-foreground">
          Horários reais e relação de Casos preenchidos automaticamente a partir do andamento da Reunião.
        </p>
      </div>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold">Início real da Reunião</dt>
          <dd>{ata.inicioReal ? formatarInstante(ata.inicioReal) : '—'}</dd>
        </div>
        <div>
          <dt className="font-semibold">Fim real da Reunião</dt>
          <dd>{ata.fimReal ? formatarInstante(ata.fimReal) : 'Registrado ao encerrar a Reunião'}</dd>
        </div>
      </dl>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-2 rounded-lg border bg-card p-3">
          <h4 className="font-semibold">Casos discutidos ({ata.casosDiscutidos.length})</h4>
          {ata.casosDiscutidos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum Caso encerrado ainda.</p>
          ) : (
            <ul className="divide-y text-sm">
              {ata.casosDiscutidos.map((caso) => (
                <li key={caso.casoId} className="space-y-0.5 py-2 first:pt-0 last:pb-0">
                  <p className="font-medium">
                    Caso {caso.usuarioSus} · {caso.protocolo ?? '—'}
                  </p>
                  <p className="text-muted-foreground">{caso.ubs}</p>
                  <p className="text-muted-foreground">
                    Discussão real: {caso.inicioReal ? formatarHora(caso.inicioReal) : '—'} às{' '}
                    {caso.fimReal ? formatarHora(caso.fimReal) : '—'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0 space-y-2 rounded-lg border bg-card p-3">
          <h4 className="font-semibold">Casos não discutidos ({ata.casosNaoDiscutidos.length})</h4>
          {ata.casosNaoDiscutidos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum Caso marcado como não discutido.</p>
          ) : (
            <ul className="divide-y text-sm">
              {ata.casosNaoDiscutidos.map((caso) => (
                <li key={caso.casoId} className="space-y-0.5 py-2 first:pt-0 last:pb-0">
                  <p className="font-medium">
                    Caso {caso.usuarioSus} · {caso.protocolo ?? '—'}
                  </p>
                  <p className="text-muted-foreground">
                    {caso.ubs} · horário previsto {caso.horario} às {caso.fim}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}

function UltimaAlteracao({ ata }: { ata: AtaParaLeitura }) {
  if (!ata.ultimaAlteracao) return <p className="text-sm text-muted-foreground">Ninguém salvou a Ata ainda.</p>
  return (
    <p className="text-sm text-muted-foreground">
      Última alteração da Ata: {ata.ultimaAlteracao.por}, em {formatarInstante(ata.ultimaAlteracao.em)}
    </p>
  )
}

function AtaSoLeitura({ ata }: { ata: AtaParaLeitura }) {
  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2">
        <LockIcon aria-hidden="true" className="size-4 shrink-0" />
        {ata.estadoDaReuniao === 'REALIZADA'
          ? 'A Reunião foi encerrada: a Ata da Reunião é só para leitura.'
          : 'Consulta da Coordenação da RAPS: a Ata da Reunião é só para leitura.'}
      </p>

      <dl className="space-y-4">
        <div className="space-y-1">
          <dt className="text-sm font-semibold">Presentes da Equipe de matriciamento</dt>
          <dd>
            {ata.presentes.length === 0 ? (
              '—'
            ) : (
              <ul className="list-disc pl-5">
                {ata.presentes.map((pessoa) => (
                  <li key={pessoa.contaId}>
                    {pessoa.nome} ({pessoa.categoriaProfissional})
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="text-sm font-semibold">Texto geral da Ata</dt>
          <dd className="break-words whitespace-pre-line">{ata.textoGeral.trim() ? ata.textoGeral : '—'}</dd>
        </div>
      </dl>

      <UltimaAlteracao ata={ata} />
    </div>
  )
}

type Retorno =
  | { tipo: 'salvo'; em: string }
  | { tipo: 'invalido'; mensagem: string; campos: Record<string, string> }
  | { tipo: 'bloqueado'; mensagem: string; campos?: Record<string, string> }

function FormularioDaAta({
  ata,
  encerrar,
  aoSalvar,
  aoEncerrar,
}: {
  ata: AtaParaLeitura
  encerrar?: Disponibilidade
  aoSalvar: () => void
  aoEncerrar: (aviso: string) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [presentes, setPresentes] = useState<string[]>(() => ata.presentes.map((pessoa) => pessoa.contaId))
  const [textoGeral, setTextoGeral] = useState(ata.textoGeral)
  const [sujo, setSujo] = useState(false)
  const [retorno, setRetorno] = useState<Retorno | null>(null)
  const [erroGrave, setErroGrave] = useState<Erro | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const resumo = useRef<HTMLDivElement>(null)

  const erros = retorno?.tipo === 'invalido' ? retorno.campos : retorno?.tipo === 'bloqueado' ? (retorno.campos ?? {}) : {}

  function alternarPresente(contaId: string, marcado: boolean) {
    setPresentes((atuais) => (marcado ? [...new Set([...atuais, contaId])] : atuais.filter((id) => id !== contaId)))
    setSujo(true)
  }

  function focarResumo() {
    requestAnimationFrame(() => resumo.current?.focus())
  }

  function salvar(): boolean {
    const salvo = servico.reuniao.salvarAta(sessao, { reuniaoId: ata.reuniaoId, presentes, textoGeral })
    if (salvo.ok) {
      setSujo(false)
      setRetorno({ tipo: 'salvo', em: salvo.dados.ultimaAlteracao?.em ?? new Date().toISOString() })
      aoSalvar()
      return true
    }
    if (salvo.erro.campos) {
      setRetorno({ tipo: 'invalido', mensagem: salvo.erro.mensagem, campos: salvo.erro.campos })
      focarResumo()
    } else {
      setErroGrave(salvo.erro)
      aoSalvar()
    }
    return false
  }

  function tentarEncerrar() {
    if (sujo && !salvar()) return
    const atual = servico.reuniao.andamentoDaReuniao(sessao, ata.reuniaoId)
    if (atual.ok && atual.dados.encerrar.disponivel) {
      setConfirmar(true)
      return
    }
    const ataAtual = servico.reuniao.ataDaReuniao(sessao, ata.reuniaoId)
    setRetorno({
      tipo: 'bloqueado',
      mensagem:
        atual.ok && !atual.dados.encerrar.disponivel
          ? atual.dados.encerrar.motivo
          : 'Complete a Ata e resolva os Casos pendentes antes de encerrar a Reunião.',
      campos: ataAtual.ok && ataAtual.dados ? ataAtual.dados.pendencias : undefined,
    })
    focarResumo()
  }

  if (erroGrave) return <ErroDoServico erro={erroGrave} />

  const bloqueado = encerrar ? !encerrar.disponivel && !sujo : false

  return (
    <form noValidate onSubmit={(evento) => evento.preventDefault()} className="space-y-5">
      <div ref={resumo} tabIndex={-1} className="outline-none">
        {retorno?.tipo === 'invalido' && (
          <Alert variant="destructive">
            <CircleAlertIcon aria-hidden="true" />
            <AlertTitle>{retorno.mensagem} O rascunho da Ata não foi salvo.</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {Object.entries(retorno.campos).map(([campo, mensagem]) => (
                  <li key={campo}>{mensagem}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
        {retorno?.tipo === 'bloqueado' && (
          <Alert variant="destructive">
            <CircleAlertIcon aria-hidden="true" />
            <AlertTitle>{retorno.mensagem}</AlertTitle>
            {retorno.campos && Object.keys(retorno.campos).length > 0 && (
              <AlertDescription>
                <ul className="list-disc pl-4">
                  {Object.entries(retorno.campos).map(([campo, mensagem]) => (
                    <li key={campo}>{mensagem}</li>
                  ))}
                </ul>
              </AlertDescription>
            )}
          </Alert>
        )}
      </div>

      <fieldset className="space-y-3 rounded-xl border p-4" aria-describedby={erros.presentes ? 'ata-presentes-erro' : undefined}>
        <legend className="px-1 text-base font-semibold">
          Presentes da Equipe de matriciamento
          <Obrigatorio />
        </legend>
        <p className="text-sm text-muted-foreground">Marque pelo menos um integrante da Equipe da Reunião presente no encontro.</p>
        <div className="space-y-2">
          {ata.equipeDaReuniao.map((pessoa) => {
            const id = `ata-presente-${pessoa.contaId}`
            const marcado = presentes.includes(pessoa.contaId)
            return (
              <div key={pessoa.contaId} className="flex items-start gap-3">
                <Checkbox
                  id={id}
                  checked={marcado}
                  onCheckedChange={(valor) => alternarPresente(pessoa.contaId, valor === true)}
                />
                <Label htmlFor={id} className="cursor-pointer font-normal leading-snug">
                  <span className="font-semibold">{pessoa.nome}</span>{' '}
                  <span className="text-muted-foreground">({pessoa.categoriaProfissional})</span>
                </Label>
              </div>
            )
          })}
        </div>
        <ErroDoCampo id="ata-presentes-erro" mensagem={erros.presentes} />
      </fieldset>

      <TextoComContador
        id="ata-texto-geral"
        rotulo="Texto geral da Ata"
        ajuda="Registre a síntese geral da Reunião, encaminhamentos coletivos e observações sobre o encontro (sem substituir o Registro de cada Caso)."
        valor={textoGeral}
        limite={ata.limiteDoTexto}
        erro={erros.textoGeral}
        obrigatorio
        placeholder="Descreva a síntese geral da Reunião..."
        aoMudar={(valor) => {
          setTextoGeral(valor)
          setSujo(true)
        }}
      />

      {encerrar && (
        <div className="space-y-2 rounded-xl bg-accent p-4 text-accent-foreground">
          <p className="flex items-start gap-2 font-medium">
            <LockIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            Para encerrar a Reunião, todos os Casos devem estar encerrados ou marcados como não discutidos, e a Ata preenchida.
          </p>
          <p id="explicacao-encerrar-reuniao" className="text-sm">
            {sujo
              ? 'Há alterações não salvas na Ata: salve o rascunho para conferir se a Reunião já pode ser encerrada.'
              : encerrar.disponivel
                ? 'Todos os Casos foram resolvidos e a Ata está completa: a Equipe já pode encerrar a Reunião.'
                : encerrar.motivo}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2 border-t pt-4">
        <UltimaAlteracao ata={ata} />
        <p aria-live="polite" aria-atomic="true" className={retorno?.tipo === 'salvo' ? 'text-sm font-medium text-success-soft-foreground' : 'sr-only'}>
          {retorno?.tipo === 'salvo' && `Rascunho da Ata salvo às ${formatarHora(retorno.em)}.`}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button type="button" variant="outline" size="lg" onClick={() => salvar()}>
          <SaveIcon aria-hidden="true" />
          Salvar rascunho da Ata
        </Button>
        {encerrar && (
          <Button
            type="button"
            size="lg"
            aria-disabled={bloqueado || undefined}
            aria-describedby="explicacao-encerrar-reuniao"
            className="aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-input aria-disabled:bg-muted aria-disabled:text-muted-foreground"
            onClick={() => (bloqueado ? focarResumo() : tentarEncerrar())}
          >
            <CheckIcon aria-hidden="true" />
            Encerrar reunião
          </Button>
        )}
      </div>

      {confirmar && (
        <DialogoEncerrarReuniao
          reuniaoId={ata.reuniaoId}
          aoCancelar={() => setConfirmar(false)}
          aoEncerrar={(aviso) => {
            setConfirmar(false)
            aoEncerrar(aviso)
          }}
        />
      )}
    </form>
  )
}
