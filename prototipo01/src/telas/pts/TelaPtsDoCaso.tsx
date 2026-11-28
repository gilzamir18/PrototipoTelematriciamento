import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  CheckIcon,
  CircleAlertIcon,
  ClipboardCheckIcon,
  ClipboardListIcon,
  ExternalLinkIcon,
  InfoIcon,
  LockIcon,
  SaveIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Erro, Perfil } from '@/servico'
import { CAMPOS_DO_PTS, type CampoDoPts, type CamposDoPts, type PtsDoCasoParaLeitura } from '@/servico/pts/area'
import { EtiquetaDoEstado } from '@/telas/caso/EtiquetaDoEstado'
import { useFocoNoPrimeiroErro } from '@/telas/organizacao/formulario'
import { TextoComContador } from '@/telas/solicitacao/campos'
import { formatarHora, formatarInstante } from '@/telas/solicitacao/formato'

const IDS_DOS_CAMPOS: Record<CampoDoPts, string> = {
  diagnostico: 'pts-diagnostico',
  objetivosDoCuidado: 'pts-objetivos',
  metasEAcoes: 'pts-metas-e-acoes',
  responsabilidades: 'pts-responsabilidades',
  avaliacaoERevisao: 'pts-avaliacao-e-revisao',
}

const PLACEHOLDERS: Record<CampoDoPts, string> = {
  diagnostico: 'Descreva a situação de saúde, principais necessidades e fatores relacionados.',
  objetivosDoCuidado: 'Defina os objetivos do cuidado.',
  metasEAcoes: 'Descreva as metas, ações, responsáveis e prazos.',
  responsabilidades: 'Defina as responsabilidades da APS, CAPS, equipe compartilhada e do usuário/família.',
  avaliacaoERevisao: 'Estabeleça como será o acompanhamento, os critérios de avaliação e a previsão de revisão do PTS.',
}

function rotaDoCaso(perfil: Perfil, casoId: string): string | null {
  if (perfil === 'PROFISSIONAL_UBS') return `/solicitacoes/${casoId}/caso`
  if (perfil === 'PROFISSIONAL_REFERENCIA' || perfil === 'MATRICIADOR') return `/equipe/casos/${casoId}`
  if (perfil === 'COORDENADOR_RAPS') return `/coordenacao/casos/${casoId}`
  return null
}

/**
 * Construção e leitura do Projeto Terapêutico Singular (pág. 30; US 23, 130–132, 137):
 * - Editável pela UBS do Caso ou pela Equipe do Caso enquanto o Caso está `EM_ACOMPANHAMENTO`
 *   ("Salvar rascunho" e "Salvar PTS").
 * - Somente leitura para o Coordenador da RAPS ou quando o Caso está `CONCLUIDO` (ou antes de
 *   chegar a `EM_ACOMPANHAMENTO`).
 */
export function TelaPtsDoCaso() {
  const { casoId = '' } = useParams()
  const { sessao, conta } = useSessaoAutenticada()
  const servico = useServico()
  const [, setVersao] = useState(0)
  const resultado = servico.pts.ptsDoCaso(sessao, casoId)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />
  const pts = resultado.dados
  const linkDoCaso = rotaDoCaso(conta.perfil, pts.casoId)

  const corDaSituacao =
    pts.situacao === 'DEFINITIVO'
      ? 'bg-success-soft text-success-soft-foreground'
      : pts.situacao === 'RASCUNHO'
        ? 'bg-warning-soft text-warning-soft-foreground'
        : 'bg-info-soft text-info-soft-foreground'

  return (
    <section aria-labelledby="titulo-tela-pts" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/pts" className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline">
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          Voltar para PTS
        </Link>
        {linkDoCaso && (
          <Link
            to={linkDoCaso}
            className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline"
          >
            Abrir o Caso
            <ExternalLinkIcon aria-hidden="true" className="size-4" />
          </Link>
        )}
      </div>

      <header className="space-y-3 rounded-2xl bg-conteudo-topo p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 id="titulo-tela-pts" className="flex items-center gap-2 text-2xl font-bold text-primary sm:text-3xl">
            <ClipboardCheckIcon aria-hidden="true" className="size-8 shrink-0" />
            Projeto Terapêutico Singular (PTS)
          </h1>
          <div className="flex flex-wrap gap-2">
            <EtiquetaDoEstado
              estado={pts.estadoDoCaso}
              motivoDaConclusao={pts.motivoDaConclusao}
              rotulo={pts.rotuloDoEstadoDoCaso}
            />
            <Badge className={`h-auto text-sm whitespace-normal ${corDaSituacao}`}>PTS: {pts.rotuloDaSituacao}</Badge>
          </div>
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-semibold">Usuário(a)</dt>
            <dd>{pts.usuarioSus}</dd>
          </div>
          <div>
            <dt className="font-semibold">Protocolo</dt>
            <dd>{pts.protocolo ?? '—'}</dd>
          </div>
          <div>
            <dt className="font-semibold">UBS de origem</dt>
            <dd>{pts.ubs}</dd>
          </div>
          <div>
            <dt className="font-semibold">Serviço matriciador</dt>
            <dd>{pts.equipe ?? '—'}</dd>
          </div>
        </dl>
      </header>

      <div data-lado="equipe" className="overflow-hidden rounded-2xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-primary px-4 py-3 text-primary-foreground sm:px-6">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <ClipboardListIcon aria-hidden="true" className="size-6 shrink-0" />
            Projeto Terapêutico Singular (PTS)
          </h2>
          <p className="font-medium">{pts.editavel ? 'Construção do PTS' : 'Só para leitura'}</p>
        </div>

        {pts.editavel ? (
          <FormularioDoPts key={pts.casoId} pts={pts} aoSalvar={() => setVersao((v) => v + 1)} />
        ) : (
          <LeituraDoPts pts={pts} />
        )}
      </div>
    </section>
  )
}

function Carimbos({ pts }: { pts: PtsDoCasoParaLeitura }) {
  if (!pts.criado || !pts.ultimaAlteracao) {
    return <p className="text-sm text-muted-foreground">Ninguém salvou o PTS ainda.</p>
  }
  return (
    <div className="space-y-0.5 text-sm text-muted-foreground">
      <p>
        Criado por {pts.criado.por}, em {formatarInstante(pts.criado.em)}
      </p>
      <p>
        Última alteração: {pts.ultimaAlteracao.por}, em {formatarInstante(pts.ultimaAlteracao.em)}
      </p>
    </div>
  )
}

function PainelLateral({
  preenchidos,
  editavel,
}: {
  preenchidos: Record<CampoDoPts, boolean>
  editavel: boolean
}) {
  return (
    <nav aria-label="Campos do PTS" className="min-w-0 space-y-2 self-start rounded-xl bg-muted p-3">
      <ol className="space-y-1">
        {CAMPOS_DO_PTS.map((item) => {
          const ok = preenchidos[item.campo]
          return (
            <li key={item.campo}>
              <button
                type="button"
                onClick={() => document.getElementById(IDS_DOS_CAMPOS[item.campo])?.focus()}
                className="flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-background"
              >
                {ok ? (
                  <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success-soft-foreground" />
                ) : (
                  <span aria-hidden="true" className="mt-0.5 size-5 shrink-0 rounded-full border-2" />
                )}
                <span>
                  {item.tituloCurto}
                  {ok && <span className="sr-only"> (preenchido)</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground">
        <ClipboardListIcon aria-hidden="true" className="size-4 shrink-0" />
        {editavel ? 'PTS (construção)' : 'PTS (só para leitura)'}
      </p>
    </nav>
  )
}

function FormularioDoPts({ pts, aoSalvar }: { pts: PtsDoCasoParaLeitura; aoSalvar: () => void }) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [campos, setCampos] = useState<CamposDoPts>(pts.campos)
  const [erro, setErro] = useState<Erro | null>(null)
  const [aviso, setAviso] = useState('')

  useFocoNoPrimeiroErro(erro, IDS_DOS_CAMPOS)

  function mudar(campo: CampoDoPts, valor: string) {
    setCampos((atuais) => ({ ...atuais, [campo]: valor }))
    if (erro?.campos?.[campo]) {
      setErro((atual) => {
        if (!atual?.campos) return atual
        const restantes = { ...atual.campos }
        delete restantes[campo]
        return Object.keys(restantes).length > 0 ? { ...atual, campos: restantes } : null
      })
    }
  }

  function gravar(tipo: 'RASCUNHO' | 'DEFINITIVO') {
    const salvo =
      tipo === 'DEFINITIVO'
        ? servico.pts.salvarDefinitivo(sessao, { casoId: pts.casoId, campos })
        : servico.pts.salvarRascunho(sessao, { casoId: pts.casoId, campos })
    if (!salvo.ok) {
      setAviso('')
      setErro(salvo.erro)
      return
    }
    setErro(null)
    const hora = salvo.dados.ultimaAlteracao ? formatarHora(salvo.dados.ultimaAlteracao.em) : ''
    setAviso(tipo === 'DEFINITIVO' ? `PTS salvo como definitivo às ${hora}.` : `Rascunho do PTS salvo às ${hora}.`)
    aoSalvar()
  }

  const preenchidos = Object.fromEntries(
    CAMPOS_DO_PTS.map(({ campo, limite }) => [campo, Boolean(campos[campo].trim()) && campos[campo].length <= limite]),
  ) as Record<CampoDoPts, boolean>

  const [diagnostico, objetivos, metas, responsabilidades, avaliacao] = CAMPOS_DO_PTS

  return (
    <form noValidate onSubmit={(evento) => evento.preventDefault()} className="space-y-4 p-4 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <PainelLateral preenchidos={preenchidos} editavel />

        <div className="min-w-0 space-y-4">
          <h3 className="text-xl font-bold text-primary">Construção do Projeto Terapêutico Singular (PTS)</h3>

          <p className="flex items-start gap-2 rounded-xl bg-accent p-4 text-sm text-accent-foreground">
            <InfoIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <span>
              {pts.optouPorPtsNoEncontro
                ? 'Você optou por construir o PTS para este caso. Registre abaixo o plano de cuidado compartilhado, com a participação do usuário e da equipe.'
                : 'Registre abaixo o plano de cuidado compartilhado, com a participação do usuário e da equipe. Todos os cinco campos são obrigatórios para salvar como definitivo; rascunho é permitido.'}
            </span>
          </p>

          {erro && (
            <Alert variant="destructive">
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

          <TextoComContador
            id={IDS_DOS_CAMPOS[diagnostico.campo]}
            rotulo={diagnostico.rotulo}
            valor={campos.diagnostico}
            limite={pts.limites.diagnostico}
            erro={erro?.campos?.diagnostico}
            obrigatorio
            placeholder={PLACEHOLDERS.diagnostico}
            aoMudar={(valor) => mudar('diagnostico', valor)}
          />

          <div className="grid gap-4 md:grid-cols-2">
            <TextoComContador
              id={IDS_DOS_CAMPOS[objetivos.campo]}
              rotulo={objetivos.rotulo}
              valor={campos.objetivosDoCuidado}
              limite={pts.limites.objetivosDoCuidado}
              erro={erro?.campos?.objetivosDoCuidado}
              obrigatorio
              placeholder={PLACEHOLDERS.objetivosDoCuidado}
              aoMudar={(valor) => mudar('objetivosDoCuidado', valor)}
            />
            <TextoComContador
              id={IDS_DOS_CAMPOS[metas.campo]}
              rotulo={metas.rotulo}
              valor={campos.metasEAcoes}
              limite={pts.limites.metasEAcoes}
              erro={erro?.campos?.metasEAcoes}
              obrigatorio
              placeholder={PLACEHOLDERS.metasEAcoes}
              aoMudar={(valor) => mudar('metasEAcoes', valor)}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <TextoComContador
              id={IDS_DOS_CAMPOS[responsabilidades.campo]}
              rotulo={responsabilidades.rotulo}
              valor={campos.responsabilidades}
              limite={pts.limites.responsabilidades}
              erro={erro?.campos?.responsabilidades}
              obrigatorio
              placeholder={PLACEHOLDERS.responsabilidades}
              aoMudar={(valor) => mudar('responsabilidades', valor)}
            />
            <TextoComContador
              id={IDS_DOS_CAMPOS[avaliacao.campo]}
              rotulo={avaliacao.rotulo}
              valor={campos.avaliacaoERevisao}
              limite={pts.limites.avaliacaoERevisao}
              erro={erro?.campos?.avaliacaoERevisao}
              obrigatorio
              placeholder={PLACEHOLDERS.avaliacaoERevisao}
              aoMudar={(valor) => mudar('avaliacaoERevisao', valor)}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t pt-4">
        <Carimbos pts={pts} />
        <p role="status" className={aviso ? 'text-sm font-medium text-success-soft-foreground' : 'sr-only'}>
          {aviso}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="lg">
          <Link to="/pts">
            <ArrowLeftIcon aria-hidden="true" />
            Voltar
          </Link>
        </Button>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" size="lg" onClick={() => gravar('RASCUNHO')}>
            <SaveIcon aria-hidden="true" />
            Salvar rascunho
          </Button>
          <Button type="button" size="lg" onClick={() => gravar('DEFINITIVO')}>
            <CheckIcon aria-hidden="true" />
            Salvar PTS
          </Button>
        </div>
      </div>
    </form>
  )
}

function LeituraDoPts({ pts }: { pts: PtsDoCasoParaLeitura }) {
  const preenchidos = Object.fromEntries(
    pts.situacaoDosCampos.map((item) => [item.campo, item.preenchido]),
  ) as Record<CampoDoPts, boolean>

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <PainelLateral preenchidos={preenchidos} editavel={false} />

        <div className="min-w-0 space-y-4">
          <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
            <LockIcon aria-hidden="true" className="size-4 shrink-0" />
            {pts.motivoSomenteLeitura}
          </p>

          <Carimbos pts={pts} />

          {!pts.existe ? (
            <p className="rounded-xl border p-4">Nenhum PTS foi registrado para este Caso.</p>
          ) : (
            <dl className="space-y-4">
              {CAMPOS_DO_PTS.map((item) => (
                <div key={item.campo} id={IDS_DOS_CAMPOS[item.campo]} tabIndex={-1} className="space-y-1 rounded-xl border p-4 outline-none">
                  <dt className="font-semibold text-primary">{item.rotulo}</dt>
                  <dd className="break-words whitespace-pre-line">
                    {pts.campos[item.campo].trim() ? pts.campos[item.campo] : '—'}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>

      <div className="border-t pt-4">
        <Button asChild variant="outline" size="lg">
          <Link to="/pts">
            <ArrowLeftIcon aria-hidden="true" />
            Voltar
          </Link>
        </Button>
      </div>
    </div>
  )
}
