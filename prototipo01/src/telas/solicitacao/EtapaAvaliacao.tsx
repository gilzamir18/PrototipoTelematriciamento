import { ChartColumnIncreasingIcon, ClipboardCheckIcon, StethoscopeIcon, TargetIcon, UsersRoundIcon } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { AvaliacaoDaEsf } from '@/servico/caso/area'
import { CartaoDeTexto, descritoPor, ErroDoCampo, Obrigatorio } from './campos'
import { MolduraDaEtapa } from './MolduraDaEtapa'
import { NECESSIDADES } from './rotulos'
import type { PropsDaEtapa } from './tipos'
import { useEtapa } from './use-etapa'

type CampoDeTexto = 'visaoDaEsf' | 'objetivos' | 'impactos' | 'sintese'

/** Etapa 5 "Avaliação da equipe" (pág. 15; US 46): a avaliação da eSF. */
export function EtapaAvaliacao({ casoId, inicial, numero, total, titulo, limites, aoSalvar, irPara }: PropsDaEtapa<'avaliacao'>) {
  const etapa = useEtapa({ casoId, etapa: 'avaliacao', inicial, aoSalvar, irPara })
  const { valores, mudar, erros } = etapa
  const texto = (campo: CampoDeTexto, obrigatorio = true) => ({
    id: campo,
    valor: valores[campo],
    limite: limites.texto,
    erro: erros[campo],
    obrigatorio,
    aoMudar: (valor: string) => mudar(campo, valor),
  })
  const marcouOutra = valores.necessidadesDeApoio.includes('OUTRA')

  function marcar(valor: AvaliacaoDaEsf['necessidadesDeApoio'][number], marcada: boolean) {
    mudar(
      'necessidadesDeApoio',
      marcada ? [...valores.necessidadesDeApoio, valor] : valores.necessidadesDeApoio.filter((v) => v !== valor),
    )
  }

  return (
    <MolduraDaEtapa
      {...etapa}
      numero={numero}
      total={total}
      titulo={titulo}
      icone={UsersRoundIcon}
      orientacao="Registre a análise da equipe da UBS sobre o caso, as principais necessidades de apoio e os objetivos esperados com o matriciamento."
    >
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <CartaoDeTexto
          {...texto('visaoDaEsf')}
          icone={TargetIcon}
          rotulo="Análise da equipe sobre o caso"
          ajuda="Principais hipóteses, compreensões e questões que orientam o cuidado."
        />

        <fieldset
          aria-describedby={descritoPor('necessidades-ajuda', erros.necessidadesDeApoio && 'necessidadesDeApoio-erro')}
          className="min-w-0 space-y-3 rounded-xl border p-4"
        >
          <legend className="flex items-center gap-2 px-1 text-base font-semibold">
            <UsersRoundIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
            <span>
              Principais necessidades de apoio da equipe
              <Obrigatorio />
            </span>
          </legend>
          <p id="necessidades-ajuda" className="text-sm text-muted-foreground">
            Pode marcar mais de uma.
          </p>
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {NECESSIDADES.map((necessidade) => (
              <div key={necessidade.valor} className="flex items-start gap-2">
                <Checkbox
                  id={`necessidade-${necessidade.valor}`}
                  checked={valores.necessidadesDeApoio.includes(necessidade.valor)}
                  aria-invalid={erros.necessidadesDeApoio ? true : undefined}
                  className="mt-0.5 bg-background"
                  onCheckedChange={(marcada) => marcar(necessidade.valor, marcada === true)}
                />
                <Label htmlFor={`necessidade-${necessidade.valor}`} className="text-sm font-normal">
                  {necessidade.rotulo}
                </Label>
              </div>
            ))}
          </div>
          <ErroDoCampo id="necessidadesDeApoio-erro" mensagem={erros.necessidadesDeApoio} />
          <div className="space-y-1.5">
            <Label htmlFor="outraNecessidade">
              Outra necessidade de apoio
              {marcouOutra && <Obrigatorio />}
            </Label>
            <Input
              id="outraNecessidade"
              value={valores.outraNecessidade}
              maxLength={limites.outraNecessidade}
              disabled={!marcouOutra}
              placeholder={marcouOutra ? 'Especifique' : 'Marque "Outra" para especificar'}
              className="bg-background"
              aria-required={marcouOutra || undefined}
              aria-invalid={erros.outraNecessidade ? true : undefined}
              aria-describedby={erros.outraNecessidade ? 'outraNecessidade-erro' : undefined}
              onChange={(evento) => mudar('outraNecessidade', evento.target.value)}
            />
            <ErroDoCampo id="outraNecessidade-erro" mensagem={erros.outraNecessidade} />
          </div>
        </fieldset>

        <CartaoDeTexto
          {...texto('objetivos')}
          icone={ClipboardCheckIcon}
          rotulo="Objetivos esperados com o apoio matricial"
          ajuda="Resultados que se pretende alcançar com a discussão e o apoio."
        />
        <CartaoDeTexto
          {...texto('impactos', false)}
          icone={ChartColumnIncreasingIcon}
          rotulo="Impactos do caso na equipe e no processo de trabalho (opcional)"
          ajuda="Repercussões no cuidado, na organização da equipe e na rotina da UBS."
        />
        <CartaoDeTexto
          {...texto('sintese')}
          icone={StethoscopeIcon}
          className="lg:col-span-2"
          rotulo="Síntese da situação e foco da discussão com a equipe matriciadora"
          ajuda="Apresente uma síntese do caso e os pontos prioritários para a discussão."
        />
      </div>
    </MolduraDaEtapa>
  )
}
