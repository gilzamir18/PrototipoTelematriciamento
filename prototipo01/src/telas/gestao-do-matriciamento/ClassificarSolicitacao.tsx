import { BarChart3Icon } from 'lucide-react'
import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import type { CasoDaEquipe, ClassificacaoDaEquipe } from '@/servico/analise/area'
import { RISCOS, rotuloDe } from '@/telas/solicitacao/rotulos'
import { COR_DO_GRAU, GRAUS_DA_EQUIPE } from './classificacao'

/**
 * "Classificar solicitação" (pág. 18; US 77): a Classificação da Equipe, gravada ao escolher. A
 * Classificação de risco da UBS fica como está; o serviço diz se a Conta pode classificar agora.
 */
export function ClassificarSolicitacao({
  caso,
  aoClassificar,
}: {
  caso: CasoDaEquipe
  aoClassificar: (caso: CasoDaEquipe) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const disponibilidade = caso.acoes.CLASSIFICAR
  const risco = caso.solicitacao.identificacao.classificacaoDeRisco

  function classificar(valor: string) {
    const resultado = servico.analise.classificar(sessao, {
      casoId: caso.casoId,
      classificacao: valor as ClassificacaoDaEquipe,
    })
    if (!resultado.ok) {
      setAviso('')
      setErro(resultado.erro.mensagem)
      return
    }
    setErro('')
    setAviso(`Classificação da Equipe registrada: ${rotuloDe(GRAUS_DA_EQUIPE, resultado.dados.classificacaoDaEquipe)}.`)
    aoClassificar(resultado.dados)
  }

  return (
    <fieldset aria-describedby="classificar-ajuda" className="min-w-0 space-y-3 rounded-xl bg-muted p-4">
      <legend className="float-left mb-1 flex w-full items-center gap-2 text-lg font-bold">
        <BarChart3Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
        Classificar solicitação
      </legend>
      <p id="classificar-ajuda" className="clear-both text-sm text-muted-foreground">
        Classificação da Equipe. O risco informado pela UBS ({risco ? rotuloDe(RISCOS, risco) : 'não informado'}) não
        muda.
        {!disponibilidade.disponivel && ` ${disponibilidade.motivo}`}
      </p>
      <RadioGroup
        value={caso.classificacaoDaEquipe ?? ''}
        onValueChange={classificar}
        disabled={!disponibilidade.disponivel}
        className="flex flex-wrap gap-2"
      >
        {GRAUS_DA_EQUIPE.map((grau) => {
          const marcado = caso.classificacaoDaEquipe === grau.valor
          return (
            <Label
              key={grau.valor}
              htmlFor={`classificacao-${grau.valor}`}
              className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-base font-semibold ${
                marcado ? `border-transparent ${COR_DO_GRAU[grau.valor]}` : 'bg-background'
              }`}
            >
              <RadioGroupItem id={`classificacao-${grau.valor}`} value={grau.valor} />
              {grau.rotulo}
            </Label>
          )
        })}
      </RadioGroup>
      <p role="status" className={aviso ? 'text-sm font-medium' : 'sr-only'}>
        {aviso}
      </p>
      {erro && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {erro}
        </p>
      )}
    </fieldset>
  )
}
