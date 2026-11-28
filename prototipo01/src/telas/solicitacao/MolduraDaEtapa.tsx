import { ArrowLeftIcon, ArrowRightIcon, CircleAlertIcon, InfoIcon, SaveIcon, type LucideIcon } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Erro } from '@/servico'
import { formatarHora } from './formato'
import type { Acao, Retorno } from './use-etapa'

/**
 * Moldura das etapas 2 a 6 (págs. 12–16): cabeçalho "N. Título" e "Etapa N de 6", a orientação,
 * o resumo do que falta ou está inválido, os campos e os botões "Voltar", "Salvar rascunho" e
 * "Avançar". Na etapa 6, `acaoFinal` ("Enviar solicitação") ocupa o lugar do "Avançar".
 */
export function MolduraDaEtapa({
  numero,
  total,
  titulo,
  icone: Icone,
  orientacao,
  retorno,
  erroGrave,
  resumo,
  salvar,
  acaoFinal,
  children,
}: {
  numero: number
  total: number
  titulo: string
  icone: LucideIcon
  orientacao: string
  retorno: Retorno | null
  erroGrave: Erro | null
  resumo: RefObject<HTMLDivElement | null>
  salvar: (acao: Acao) => void
  /** Só na última etapa: o botão que substitui o "Avançar". */
  acaoFinal?: ReactNode
  children: ReactNode
}) {
  if (erroGrave) return <ErroDoServico erro={erroGrave} />
  const ultima = numero === total
  return (
    <form noValidate onSubmit={(evento) => evento.preventDefault()} className="space-y-6">
      <section aria-labelledby="titulo-etapa" className="overflow-hidden rounded-2xl border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-2 bg-accent px-4 py-3 sm:px-6">
          <h2
            id="titulo-etapa"
            tabIndex={-1}
            className="flex items-center gap-2 text-xl font-bold text-accent-foreground outline-none"
          >
            <Icone aria-hidden="true" className="size-6 shrink-0" />
            {numero}. {titulo}
          </h2>
          <p className="font-medium text-accent-foreground">
            Etapa {numero} de {total}
          </p>
        </header>

        <div className="space-y-6 p-4 sm:p-6">
          <p className="flex gap-2 rounded-lg bg-info-soft px-3 py-2 text-sm text-info-soft-foreground">
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {orientacao} Os campos com * são obrigatórios para enviar.
          </p>

          <div ref={resumo} tabIndex={-1} className="outline-none">
            {retorno?.tipo === 'pendencias' && (
              <Alert variant="destructive">
                <CircleAlertIcon aria-hidden="true" />
                <AlertTitle>Para avançar, preencha:</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-4">
                    {Object.entries(retorno.campos).map(([campo, mensagem]) => (
                      <li key={campo}>{mensagem}</li>
                    ))}
                  </ul>
                  <p className="mt-1">O rascunho foi salvo assim mesmo.</p>
                </AlertDescription>
              </Alert>
            )}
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
          </div>

          {children}
        </div>
      </section>

      <p
        role="status"
        className={retorno?.tipo === 'salvo' ? 'text-sm font-medium text-success-soft-foreground' : 'sr-only'}
      >
        {retorno?.tipo === 'salvo' && `Rascunho salvo às ${formatarHora(retorno.em)}.`}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => salvar({ tipo: 'sair', destino: numero - 1 })}
        >
          <ArrowLeftIcon aria-hidden="true" />
          Voltar
        </Button>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" size="lg" onClick={() => salvar({ tipo: 'rascunho' })}>
            <SaveIcon aria-hidden="true" />
            Salvar rascunho
          </Button>
          {ultima ? (
            acaoFinal
          ) : (
            <Button type="button" size="lg" onClick={() => salvar({ tipo: 'avancar', destino: numero + 1 })}>
              Avançar
              <ArrowRightIcon aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </form>
  )
}
