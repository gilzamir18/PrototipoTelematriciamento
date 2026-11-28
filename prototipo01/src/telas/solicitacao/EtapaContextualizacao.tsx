import {
  HouseIcon,
  MessageCircleIcon,
  NotepadTextIcon,
  StethoscopeIcon,
  TargetIcon,
  UserRoundIcon,
  UsersRoundIcon,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { Contextualizacao } from '@/servico/caso/area'
import { CartaoDeTexto, Obrigatorio, TextoComContador } from './campos'
import { MolduraDaEtapa } from './MolduraDaEtapa'
import type { PropsDaEtapa } from './tipos'
import { useEtapa } from './use-etapa'

/** Etapa 2 "Contextualização do caso" (pág. 12; US 43). */
export function EtapaContextualizacao({ casoId, inicial, numero, total, titulo, limites, aoSalvar, irPara }: PropsDaEtapa<'contextualizacao'>) {
  const etapa = useEtapa({ casoId, etapa: 'contextualizacao', inicial, aoSalvar, irPara })
  const { valores, mudar, erros } = etapa
  const texto = (campo: keyof Contextualizacao) => ({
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
      icone={NotepadTextIcon}
      orientacao="Descreva aspectos da pessoa, da família, do ambiente e o problema apresentado, considerando as diferentes perspectivas."
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <CartaoDeTexto
          {...texto('pessoa')}
          icone={UserRoundIcon}
          rotulo="Informações sobre a pessoa"
          ajuda="Condições de saúde, história de vida, trabalho, rotina, vínculos, uso de substâncias etc."
        />
        <CartaoDeTexto
          {...texto('familia')}
          icone={UsersRoundIcon}
          rotulo="Informações sobre a família"
          ajuda="Composição, relações, vínculos, apoio, conflitos, cuidados, participação no cuidado etc."
        />
        <CartaoDeTexto
          {...texto('ambiente')}
          icone={HouseIcon}
          rotulo="Informações sobre o ambiente"
          ajuda="Moradia, condições do território, escola, trabalho, rede de apoio, situações de vulnerabilidade etc."
        />
      </div>

      <fieldset className="space-y-4 rounded-xl border p-4">
        <legend className="flex items-center gap-2 px-1 text-lg font-bold">
          <TargetIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
          <span>
            Problema apresentado no atendimento
            <Obrigatorio />
          </span>
        </legend>
        <p className="text-sm text-muted-foreground">Os três campos são obrigatórios.</p>
        <div className="grid gap-4 lg:grid-cols-3">
          <CampoDoProblema icone={MessageCircleIcon}>
            <TextoComContador
              {...texto('problemaNasPalavrasDaPessoa')}
              semAsterisco
              rotulo="Nas palavras da pessoa (usuário[a])"
              placeholder="Descreva como a pessoa percebe e relata o problema..."
            />
          </CampoDoProblema>
          <CampoDoProblema icone={UsersRoundIcon}>
            <TextoComContador
              {...texto('problemaNaVisaoFamiliar')}
              semAsterisco
              rotulo="Visão familiar"
              placeholder="Descreva como a família compreende a situação..."
            />
          </CampoDoProblema>
          <CampoDoProblema icone={StethoscopeIcon}>
            <TextoComContador
              {...texto('problemaNaOpiniaoDaEsf')}
              semAsterisco
              rotulo="Opinião da equipe (profissionais da UBS)"
              placeholder="Registre a análise da equipe sobre o problema, hipóteses e principais necessidades de apoio..."
            />
          </CampoDoProblema>
        </div>
      </fieldset>
    </MolduraDaEtapa>
  )
}

function CampoDoProblema({ icone: Icone, children }: { icone: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex min-w-0 gap-2">
      <Icone aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
