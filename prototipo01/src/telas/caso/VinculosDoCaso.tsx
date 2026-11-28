import { ArrowRightIcon, CopyPlusIcon, GitBranchIcon, Link2Icon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Erro } from '@/servico'
import type { CasoVinculado } from '@/servico/caso/area'
import { formatarData } from '@/telas/solicitacao/formato'
import { EtiquetaDoEstado } from './EtiquetaDoEstado'

export type PerfilDeLeituraDoCaso = 'UBS' | 'EQUIPE' | 'COORDENACAO'

/** Endereço do Caso vinculado conforme o Perfil de quem lê (US 135). */
function enderecoDoCaso(perfil: PerfilDeLeituraDoCaso, caso: CasoVinculado): string {
  if (perfil === 'UBS') {
    return caso.estado === 'RASCUNHO' ? `/solicitacoes/${caso.casoId}` : `/solicitacoes/${caso.casoId}/caso`
  }
  if (perfil === 'EQUIPE') return `/equipe/casos/${caso.casoId}`
  return `/coordenacao/casos/${caso.casoId}`
}

function tituloDoVinculo(caso: CasoVinculado): string {
  return caso.protocolo ?? 'Rascunho (sem protocolo)'
}

function ItemDeVinculo({ perfil, caso, papel }: { perfil: PerfilDeLeituraDoCaso; caso: CasoVinculado; papel: string }) {
  const titulo = tituloDoVinculo(caso)
  return (
    <Link
      to={enderecoDoCaso(perfil, caso)}
      className="group flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-3 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-primary group-hover:underline">
            <span className="sr-only">{papel}: </span>
            {titulo}
          </span>
          <EtiquetaDoEstado
            estado={caso.estado}
            motivoDaConclusao={caso.motivoDaConclusao}
            rotulo={caso.rotuloDoEstado}
          />
        </div>
        {caso.tema && <p className="break-words text-sm text-foreground">{caso.tema}</p>}
        {caso.dataDaSolicitacao && (
          <p className="text-xs text-muted-foreground">Solicitação de {formatarData(caso.dataDaSolicitacao)}</p>
        )}
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
        {perfil === 'UBS' && caso.estado === 'RASCUNHO' ? 'Continuar rascunho' : 'Abrir Caso'}
        <ArrowRightIcon aria-hidden="true" className="size-4" />
      </span>
    </Link>
  )
}

/**
 * Vínculos entre Caso de origem e Casos derivados (US 134, 135; ADR 0008), e o botão
 * "Nova solicitação a partir deste Caso" para a UBS quando o encerramento indicou novo
 * matriciamento "Sim" ou "A definir" com o Caso em acompanhamento ou concluído.
 */
export function VinculosDoCaso({
  casoId,
  perfil,
  nivel: Titulo = 'h2',
}: {
  casoId: string
  perfil: PerfilDeLeituraDoCaso
  nivel?: 'h2' | 'h3'
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const navegar = useNavigate()
  const [erro, setErro] = useState<Erro | null>(null)

  const resultado = servico.caso.vinculosDoCaso(sessao, casoId)
  if (!resultado.ok) return null
  const { casoDeOrigem, casosDerivados, novaSolicitacao } = resultado.dados
  const mostrarAcao = perfil === 'UBS' && novaSolicitacao.disponivel

  if (!casoDeOrigem && casosDerivados.length === 0 && !mostrarAcao) return null

  function criarNovaSolicitacao() {
    setErro(null)
    const criado = servico.caso.criarCasoDerivado(sessao, casoId)
    if (!criado.ok) {
      setErro(criado.erro)
      return
    }
    navegar(`/solicitacoes/${criado.dados.casoId}`, {
      state: {
        avisoDerivacao:
          'Nova solicitação criada a partir do Caso anterior. Revise os dados, confirme na etapa 6 e anexe arquivos se precisar.',
      },
    })
  }

  const tituloId = `titulo-vinculos-do-caso-${casoId}`

  return (
    <section aria-labelledby={tituloId} className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <Titulo id={tituloId} className="flex flex-wrap items-center gap-2 text-lg font-bold">
            <GitBranchIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
            Novo matriciamento e vínculos do Caso
          </Titulo>
          {mostrarAcao && (
            <p className="text-sm text-muted-foreground">
              O encerramento do encontro indicou possibilidade de novo matriciamento. Abrir uma nova Solicitação cria um
              rascunho preenchido a partir deste Caso, sem alterar o Caso atual nem copiar os Anexos.
            </p>
          )}
        </div>
        {mostrarAcao && (
          <Button type="button" onClick={criarNovaSolicitacao} className="w-full sm:w-auto">
            <CopyPlusIcon aria-hidden="true" />
            Nova solicitação a partir deste Caso
          </Button>
        )}
      </div>

      {erro && <ErroDoServico erro={erro} />}

      {casoDeOrigem && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">Caso de origem</p>
          <ItemDeVinculo perfil={perfil} caso={casoDeOrigem} papel="Caso de origem" />
        </div>
      )}

      {casosDerivados.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">
            {casosDerivados.length === 1 ? 'Caso derivado' : `Casos derivados (${casosDerivados.length})`}
          </p>
          <ul className="space-y-2">
            {casosDerivados.map((derivado) => (
              <li key={derivado.casoId}>
                <ItemDeVinculo perfil={perfil} caso={derivado} papel="Caso derivado" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

/** Referência ao Caso de origem no rascunho e no resumo da Solicitação da UBS (US 134, 135). */
export function AvisoCasoDeOrigem({ casoDeOrigem }: { casoDeOrigem: CasoVinculado }) {
  const titulo = tituloDoVinculo(casoDeOrigem)
  return (
    <Alert className="border-info-soft-foreground/25 bg-info-soft text-info-soft-foreground">
      <Link2Icon aria-hidden="true" />
      <AlertTitle>Solicitação aberta a partir do Caso {titulo}</AlertTitle>
      <AlertDescription className="space-y-2 text-info-soft-foreground">
        <p>
          Os dados das etapas foram copiados do Caso anterior ({casoDeOrigem.rotuloDoEstado}), sem os Anexos e com a
          confirmação da etapa 6 desmarcada. O Caso de origem não é alterado.
        </p>
        <p>
          <Link
            to={`/solicitacoes/${casoDeOrigem.casoId}/caso`}
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:no-underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Abrir Caso de origem ({titulo})
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
        </p>
      </AlertDescription>
    </Alert>
  )
}
