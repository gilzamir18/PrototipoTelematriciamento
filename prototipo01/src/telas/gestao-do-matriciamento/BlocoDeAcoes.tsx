import { CalendarDaysIcon, CheckCircle2Icon, MessageCircleIcon, Undo2Icon, type LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
import { Button } from '@/components/ui/button'
import type { AcaoDaAnalise, CasoDaEquipe } from '@/servico/analise/area'
import { DialogoAgendar } from '@/telas/reuniao/DialogoAgendar'
import { DialogoConcluirCaso } from './DialogoConcluirCaso'
import { DialogoDevolucao } from './DialogoDevolucao'
import { SolicitarInformacoes } from './DialogoSolicitarInformacoes'

type AcaoDoBloco = Exclude<AcaoDaAnalise, 'CLASSIFICAR'>

/**
 * O botão que abre o diálogo de uma ação; depois de a ação dar certo, chame `aoConcluir` para a tela
 * reler o serviço. O `aviso`, se vier, é anunciado no Caso (`role="status"`).
 */
type DialogoDaAcao = ComponentType<{ caso: CasoDaEquipe; rotulo: string; aoConcluir: (aviso?: string) => void }>

const ACOES_DA_ANALISE: readonly { acao: AcaoDoBloco; rotulo: string; icone: LucideIcon }[] = [
  { acao: 'AGENDAR', rotulo: 'Agendar reunião de matriciamento', icone: CalendarDaysIcon },
  { acao: 'SOLICITAR_INFORMACOES', rotulo: 'Solicitar informações adicionais', icone: MessageCircleIcon },
  { acao: 'DEVOLVER', rotulo: 'Devolver à UBS (com orientações)', icone: Undo2Icon },
]

const ACOES_DO_ACOMPANHAMENTO: readonly { acao: AcaoDoBloco; rotulo: string; icone: LucideIcon }[] = [
  { acao: 'CONCLUIR', rotulo: 'Concluir Caso', icone: CheckCircle2Icon },
]

/**
 * Onde cada ticket liga o diálogo da sua ação: Agendar (#16), Solicitar informações (#14),
 * Devolver (#15) e Concluir Caso (#23). Enquanto a ação não tem diálogo, o botão aparece indisponível.
 */
const DIALOGOS: Partial<Record<AcaoDoBloco, DialogoDaAcao>> = {
  AGENDAR: DialogoAgendar,
  SOLICITAR_INFORMACOES: SolicitarInformacoes,
  DEVOLVER: DialogoDevolucao,
  CONCLUIR: DialogoConcluirCaso,
}

const AINDA_NAO_DISPONIVEL = 'Esta ação ainda não está disponível no protótipo.'

/**
 * Bloco "Ações" do Caso (pág. 18; US 81, 82, 136). Chama-se "Ações", e não "Encaminhamentos", para
 * não confundir com os Encaminhamentos da Reunião. O serviço diz o que a Conta pode fazer e por quê
 * não: para o Matriciador, agendar, devolver e concluir ficam indisponíveis, com a explicação.
 */
export function BlocoDeAcoes({ caso, aoConcluir }: { caso: CasoDaEquipe; aoConcluir: (aviso?: string) => void }) {
  const emAcompanhamentoOuConcluido =
    caso.estado === 'EM_ACOMPANHAMENTO' || (caso.estado === 'CONCLUIDO' && caso.motivoDaConclusao === 'CONCLUIDO')
  const acoes = emAcompanhamentoOuConcluido ? ACOES_DO_ACOMPANHAMENTO : ACOES_DA_ANALISE

  return (
    <section aria-labelledby="titulo-acoes" className="min-w-0 space-y-3 rounded-xl bg-muted p-4">
      <h3 id="titulo-acoes" className="text-lg font-bold">
        Ações
      </h3>
      <ul className={acoes.length === 1 ? 'grid gap-3' : 'grid gap-3 md:grid-cols-3 2xl:grid-cols-1'}>
        {acoes.map(({ acao, rotulo, icone: Icone }) => {
          const disponibilidade = caso.acoes[acao]
          const Dialogo = DIALOGOS[acao]
          if (disponibilidade.disponivel && Dialogo) {
            return (
              <li key={acao}>
                <Dialogo caso={caso} rotulo={rotulo} aoConcluir={aoConcluir} />
              </li>
            )
          }
          const explicacao = disponibilidade.disponivel ? AINDA_NAO_DISPONIVEL : disponibilidade.motivo
          const idDaExplicacao = `acao-${acao}-explicacao`
          return (
            <li key={acao} className="space-y-1">
              <Button
                type="button"
                variant="outline"
                aria-disabled="true"
                aria-describedby={idDaExplicacao}
                className="h-auto min-h-10 w-full cursor-not-allowed border-dashed bg-background py-2 whitespace-normal text-muted-foreground hover:bg-background hover:text-muted-foreground"
              >
                <Icone aria-hidden="true" />
                {rotulo}
              </Button>
              <p id={idDaExplicacao} className="text-sm">
                {explicacao}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
