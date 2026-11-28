import { CalendarDaysIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { VerDetalhesDoAgendamento } from './DetalhesDoAgendamento'
import { dataComDiaDaSemana } from './formato'

const CHAVE = 'faixas-de-agendamento-fechadas'

/** As faixas fechadas nesta aba do navegador: preferência de quem vê, não regra (fica fora do serviço). */
function lerFechadas(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE) ?? '[]') as string[]
  } catch {
    return []
  }
}

function gravarFechadas(fechadas: string[]) {
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(fechadas))
  } catch {
    // Sem sessionStorage (navegação privada restrita): a faixa só fica fechada até sair da tela.
  }
}

/**
 * "Telematriciamento agendado pelo CAPS!" (pág. 21; US 31): uma faixa na tela inicial da UBS para
 * cada Caso da UBS com Reunião agendada, com "Ver detalhes do agendamento" e o botão de fechar.
 */
export function FaixaTelematriciamentoAgendado() {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [fechadas, setFechadas] = useState(lerFechadas)
  const agenda = servico.reuniao.agenda(sessao)
  if (!agenda.ok) return null
  const faixas = agenda.dados
    .filter((reuniao) => reuniao.estado === 'AGENDADA')
    .flatMap((reuniao) => reuniao.casos.map((caso) => ({ chave: `${reuniao.reuniaoId}:${caso.casoId}`, reuniao, caso })))
    .filter(({ chave }) => !fechadas.includes(chave))
  if (faixas.length === 0) return null

  function fechar(chave: string) {
    const novas = [...fechadas, chave]
    setFechadas(novas)
    gravarFechadas(novas)
    // O botão some com a faixa: o foco segue para o primeiro atalho da tela inicial.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('nav[aria-label="Atalhos"] a')?.focus())
  }

  return (
    <div className="space-y-3">
      {faixas.map(({ chave, reuniao, caso }) => (
        <section
          key={chave}
          aria-labelledby={`faixa-${chave}-titulo`}
          className="flex flex-wrap items-center gap-4 rounded-xl border-l-4 border-success bg-success-soft p-4 text-success-soft-foreground"
        >
          <CalendarDaysIcon aria-hidden="true" className="size-10 shrink-0" />
          <div className="min-w-0 flex-1 basis-64">
            <h2 id={`faixa-${chave}-titulo`} className="text-lg font-bold">
              Telematriciamento agendado pelo CAPS!
            </h2>
            <p>
              O {reuniao.equipe.nome} agendou um encontro de matriciamento para o caso “{caso.usuarioSus}”, em{' '}
              {dataComDiaDaSemana(reuniao.data)}, às {caso.horario}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <VerDetalhesDoAgendamento casoId={caso.casoId} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Fechar o aviso do telematriciamento do caso ${caso.usuarioSus}`}
              onClick={() => fechar(chave)}
            >
              <XIcon aria-hidden="true" />
            </Button>
          </div>
        </section>
      ))}
    </div>
  )
}
