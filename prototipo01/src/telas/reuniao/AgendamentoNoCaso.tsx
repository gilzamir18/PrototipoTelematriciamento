import { CalendarCheckIcon, VideoIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { VerDetalhesDoAgendamento } from './DetalhesDoAgendamento'
import { dataComDiaDaSemana, minutos, ROTULO_DA_MODALIDADE } from './formato'

/**
 * A Reunião de matriciamento de um Caso, na tela do Caso (US 69): data, horário do Caso,
 * modalidade e local, com "Ver detalhes do agendamento" e, na Reunião remota, "Acessar sala do
 * telematriciamento" para quem participa. Some quando o Caso não tem Reunião agendada ou em andamento.
 */
export function AgendamentoNoCaso({ casoId, nivel: Titulo = 'h2' }: { casoId: string; nivel?: 'h2' | 'h3' }) {
  const { sessao, conta } = useSessaoAutenticada()
  const servico = useServico()
  const resultado = servico.reuniao.agendamentoDoCaso(sessao, casoId)
  if (!resultado.ok || !resultado.dados) return null
  const reuniao = resultado.dados
  const caso = reuniao.casos[0]
  const daEquipeDaReuniao =
    reuniao.profissionalDeReferencia?.contaId === conta.id || reuniao.composicao.some((p) => p.contaId === conta.id)
  const participaDaUbs = conta.perfil === 'PROFISSIONAL_UBS' && caso.participantesDaUbs.some((p) => p.contaId === conta.id)
  const mostrarSala =
    reuniao.modalidade === 'REMOTO' && ((daEquipeDaReuniao && reuniao.estado === 'EM_ANDAMENTO') || participaDaUbs)
  const destinoDaSala = participaDaUbs ? `/agenda/${reuniao.reuniaoId}/sala?caso=${caso.casoId}` : `/agenda/${reuniao.reuniaoId}/sala`

  return (
    <section
      aria-labelledby="titulo-agendamento-no-caso"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success bg-success-soft p-4 text-success-soft-foreground"
    >
      <div className="min-w-0 space-y-1">
        <Titulo id="titulo-agendamento-no-caso" className="flex items-center gap-2 text-lg font-bold">
          <CalendarCheckIcon aria-hidden="true" className="size-6 shrink-0" />
          Reunião de matriciamento {reuniao.rotuloDoEstado.toLowerCase()}
        </Titulo>
        <p>
          {dataComDiaDaSemana(reuniao.data)}, das {caso.horario} às {caso.fim} ({minutos(caso.duracaoEmMinutos)}) ·{' '}
          {ROTULO_DA_MODALIDADE[reuniao.modalidade]}
          {reuniao.local && ` · ${reuniao.local}`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {mostrarSala && (
          <Button asChild>
            <Link to={destinoDaSala}>
              <VideoIcon aria-hidden="true" />
              Acessar sala do telematriciamento
            </Link>
          </Button>
        )}
        <VerDetalhesDoAgendamento casoId={casoId} />
      </div>
    </section>
  )
}
