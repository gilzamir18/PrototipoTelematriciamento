import {
  ClipboardListIcon,
  FileTextIcon,
  GoalIcon,
  InfoIcon,
  PaperclipIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { useState } from 'react'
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
import { Label } from '@/components/ui/label'
import type { InformacoesDoCasoNaSala } from '@/servico/reuniao/area'
import { ListaDeAnexos } from '@/telas/anexo/ListaDeAnexos'
import { AbasDaSolicitacao } from '@/telas/caso/AbasDaSolicitacao'
import { COR_DO_RISCO } from '@/telas/caso/CabecalhoDoCaso'
import { NECESSIDADES, RISCOS, rotuloDe } from '@/telas/solicitacao/rotulos'

const ROTULO_CLASSIFICACAO_EQUIPE = {
  BAIXA: 'Baixa (Equipe)',
  MEDIA: 'Média (Equipe)',
  ALTA: 'Alta (Equipe)',
} as const

/**
 * Painel "Informações" do Caso em discussão na sala (US 110): tema, protocolo, risco, pauta
 * (objetivos, para marcar durante a discussão) e Documentos do caso (Anexos e Resumo da
 * solicitação).
 */
export function PainelInformacoes({ caso }: { caso: InformacoesDoCasoNaSala }) {
  const [marcados, setMarcados] = useState<number[]>([])
  const [abrirSolicitacao, setAbrirSolicitacao] = useState(false)

  function alternarItem(indice: number) {
    setMarcados((atuais) => (atuais.includes(indice) ? atuais.filter((i) => i !== indice) : [...atuais, indice]))
  }

  const solicitacao = caso.resumoDaSolicitacao.solicitacao
  const necessidades = NECESSIDADES.filter((n) => solicitacao.avaliacao.necessidadesDeApoio.includes(n.valor)).map((n) =>
    n.valor === 'OUTRA' ? `Outra: ${solicitacao.avaliacao.outraNecessidade}` : n.rotulo,
  )

  return (
    <section aria-labelledby="titulo-informacoes-caso" className="min-w-0 space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <h2 id="titulo-informacoes-caso" tabIndex={-1} className="flex items-center gap-2 text-xl font-bold text-primary outline-none">
          <InfoIcon aria-hidden="true" className="size-6 shrink-0" />
          Informações do Caso em discussão
        </h2>
        <span className="text-sm font-semibold">Protocolo: {caso.protocolo ?? '—'}</span>
      </header>

      <dl className="grid gap-3 rounded-xl bg-muted p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="min-w-0 sm:col-span-2 lg:col-span-3">
          <dt className="text-sm font-semibold">Tema do Caso</dt>
          <dd className="break-words">{caso.tema ?? 'Não informado'}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm font-semibold">Usuário(a) e origem</dt>
          <dd className="break-words">
            {caso.usuarioSus} · {caso.ubs}
            {caso.esf && ` (${caso.esf})`}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="flex items-center gap-1 text-sm font-semibold">
            <TriangleAlertIcon aria-hidden="true" className="size-4 text-primary" />
            Classificação de risco (UBS)
          </dt>
          <dd className="mt-1">
            {caso.classificacaoDeRisco ? (
              <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-semibold ${COR_DO_RISCO[caso.classificacaoDeRisco]}`}>
                {rotuloDe(RISCOS, caso.classificacaoDeRisco)}
              </span>
            ) : (
              '—'
            )}
            {caso.classificacaoDaEquipe && (
              <span className="ml-2 inline-block rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                {ROTULO_CLASSIFICACAO_EQUIPE[caso.classificacaoDaEquipe]}
              </span>
            )}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm font-semibold">Horário previsto do Caso</dt>
          <dd>
            {caso.horario} às {caso.fim} ({caso.duracaoEmMinutos} min)
          </dd>
        </div>
      </dl>

      <section aria-labelledby="titulo-pauta-objetivos" className="space-y-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="titulo-pauta-objetivos" className="flex items-center gap-2 text-lg font-bold text-primary">
            <GoalIcon aria-hidden="true" className="size-5 shrink-0" />
            Pauta (objetivos do encontro)
          </h3>
          {caso.itensDaPauta.length > 0 && (
            <span className="text-sm text-muted-foreground">
              {marcados.length} de {caso.itensDaPauta.length} {caso.itensDaPauta.length === 1 ? 'item marcado' : 'itens marcados'}
            </span>
          )}
        </div>
        {caso.itensDaPauta.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum objetivo cadastrado no agendamento.</p>
        ) : (
          <ul className="space-y-2">
            {caso.itensDaPauta.map((item, indice) => {
              const id = `pauta-objetivo-${indice}`
              const marcado = marcados.includes(indice)
              return (
                <li key={id} className="flex items-start gap-3 rounded-lg bg-muted/60 p-2.5">
                  <Checkbox
                    id={id}
                    checked={marcado}
                    onCheckedChange={() => alternarItem(indice)}
                    className="mt-0.5"
                  />
                  <Label htmlFor={id} className={`cursor-pointer text-sm leading-snug font-normal ${marcado ? 'line-through text-muted-foreground' : ''}`}>
                    {item}
                  </Label>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-documentos-do-caso" className="space-y-4 rounded-xl border p-4">
        <h3 id="titulo-documentos-do-caso" className="flex items-center gap-2 text-lg font-bold text-primary">
          <PaperclipIcon aria-hidden="true" className="size-5 shrink-0" />
          Documentos do caso
        </h3>

        <ListaDeAnexos anexos={caso.anexos} mostrarCategoria />

        <div className="space-y-3 rounded-xl border bg-muted/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-2 font-bold">
              <FileTextIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
              Resumo da solicitação
            </h4>
            <Button type="button" variant="outline" size="sm" onClick={() => setAbrirSolicitacao(true)}>
              <ClipboardListIcon aria-hidden="true" />
              Ver Solicitação completa
            </Button>
          </div>
          <dl className="grid gap-3 text-sm md:grid-cols-2">
            <div className="min-w-0">
              <dt className="font-semibold">Motivo do matriciamento</dt>
              <dd className="break-words">{solicitacao.identificacao.motivo || 'Não preenchido'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="font-semibold">Síntese da equipe da UBS</dt>
              <dd className="break-words">{solicitacao.avaliacao.sintese || 'Não preenchido'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="font-semibold">Opinião da eSF</dt>
              <dd className="break-words">{solicitacao.contextualizacao.problemaNaOpiniaoDaEsf || 'Não preenchido'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="font-semibold">Principais necessidades de apoio</dt>
              <dd className="break-words">{necessidades.length > 0 ? necessidades.join('; ') : 'Não preenchido'}</dd>
            </div>
          </dl>
        </div>
      </section>

      <Dialog open={abrirSolicitacao} onOpenChange={setAbrirSolicitacao}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader className="pr-8">
            <DialogTitle>Resumo completo da Solicitação — Caso {caso.usuarioSus}</DialogTitle>
            <DialogDescription>
              Protocolo {caso.protocolo ?? '—'} · {caso.ubs}
              {caso.esf && ` (${caso.esf})`}
            </DialogDescription>
          </DialogHeader>
          <AbasDaSolicitacao
            caso={caso.resumoDaSolicitacao}
            anexos={{
              quantidade: caso.anexos.length,
              conteudo: <ListaDeAnexos anexos={caso.anexos} mostrarCategoria />,
            }}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Fechar
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
