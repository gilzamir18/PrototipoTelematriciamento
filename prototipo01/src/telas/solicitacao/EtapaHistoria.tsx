import {
  ActivityIcon,
  CalendarDaysIcon,
  ChartColumnIncreasingIcon,
  PillIcon,
  UsersRoundIcon,
  ZapIcon,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { HistoriaEIntervencoes } from '@/servico/caso/area'
import { CartaoDeTexto, descritoPor, ErroDoCampo, Obrigatorio } from './campos'
import { MolduraDaEtapa } from './MolduraDaEtapa'
import type { PropsDaEtapa } from './tipos'
import { useEtapa } from './use-etapa'

type CampoDeTexto = Exclude<keyof HistoriaEIntervencoes, 'inicioDoProblema'>

/** Etapa 3 "História e intervenções" (pág. 13; US 44). */
export function EtapaHistoria({ casoId, inicial, numero, total, titulo, limites, aoSalvar, irPara }: PropsDaEtapa<'historia'>) {
  const etapa = useEtapa({ casoId, etapa: 'historia', inicial, aoSalvar, irPara })
  const { valores, mudar, erros } = etapa
  const texto = (campo: CampoDeTexto) => ({
    id: campo,
    valor: valores[campo],
    limite: limites.texto,
    erro: erros[campo],
    obrigatorio: true,
    aoMudar: (valor: string) => mudar(campo, valor),
  })

  return (
    <MolduraDaEtapa
      {...etapa}
      numero={numero}
      total={total}
      titulo={titulo}
      icone={CalendarDaysIcon}
      orientacao="Descreva a evolução do problema, os principais fatores envolvidos e as intervenções já realizadas pela equipe ou por outros serviços."
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 gap-3 rounded-xl border p-4">
          <CalendarDaysIcon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="inicioDoProblema" className="text-base font-semibold">
              Início do problema
              <Obrigatorio />
            </Label>
            <p id="inicioDoProblema-ajuda" className="text-sm text-muted-foreground">
              Quando começaram os sinais/dificuldades?
            </p>
            <Input
              id="inicioDoProblema"
              type="date"
              className="bg-background"
              value={valores.inicioDoProblema ?? ''}
              aria-required
              aria-invalid={erros.inicioDoProblema ? true : undefined}
              aria-describedby={descritoPor('inicioDoProblema-ajuda', erros.inicioDoProblema && 'inicioDoProblema-erro')}
              onChange={(evento) => mudar('inicioDoProblema', evento.target.value || null)}
            />
            <ErroDoCampo id="inicioDoProblema-erro" mensagem={erros.inicioDoProblema} />
          </div>
        </div>
        <CartaoDeTexto
          {...texto('fatorDesencadeante')}
          icone={ZapIcon}
          rotulo="Fator desencadeante"
          ajuda="Eventos, situações ou condições que possam ter contribuído para o problema."
        />
        <CartaoDeTexto
          {...texto('manifestacoesSintomaticas')}
          icone={ActivityIcon}
          rotulo="Manifestações sintomáticas"
          ajuda="Principais sinais, sintomas e comportamentos observados."
        />
        <CartaoDeTexto
          {...texto('evolucao')}
          icone={ChartColumnIncreasingIcon}
          rotulo="Evolução do problema"
          ajuda="Como tem se apresentado ao longo do tempo? Houve piora, estabilidade ou melhora?"
        />
        <CartaoDeTexto
          {...texto('intervencoesRealizadas')}
          icone={PillIcon}
          rotulo="Intervenções biológicas ou psicossociais realizadas"
          ajuda="Condutas, tratamentos, ações terapêuticas, orientações ou acompanhamentos já realizados (pela UBS, CAPS ou outros serviços)."
        />
        <CartaoDeTexto
          {...texto('compartilhamento')}
          icone={UsersRoundIcon}
          rotulo="Compartilhamento do caso"
          ajuda="Com quem o caso tem sido discutido (profissionais da UBS, eCR, CAPS, outros serviços da rede etc.)?"
        />
      </div>
    </MolduraDaEtapa>
  )
}
