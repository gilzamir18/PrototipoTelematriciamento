import { ClipboardCheckIcon, EyeIcon, MessageCircleIcon, PaperclipIcon, UsersRoundIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { Participacao, ParticipacaoEEnvio } from '@/servico/caso/area'
import { AnexosDaSolicitacao } from '@/telas/anexo/AnexosDaSolicitacao'
import { CartaoDeTexto, descritoPor, ErroDoCampo, Obrigatorio } from './campos'
import { EnviarSolicitacao } from './DialogoEnvio'
import { MolduraDaEtapa } from './MolduraDaEtapa'
import { PARTICIPACOES } from './rotulos'
import type { PropsDaEtapa } from './tipos'
import { useEtapa } from './use-etapa'

/**
 * Etapa 6 "Participação e envio" (pág. 16; US 47, 52), com os Anexos (US 55–58). "Visualizar resumo
 * da solicitação" grava a etapa e abre o resumo; "Enviar solicitação" grava a etapa e abre o modal do
 * Envio (`DialogoEnvio`).
 */
export function EtapaParticipacao({ casoId, inicial, numero, total, titulo, limites, aoSalvar, irPara }: PropsDaEtapa<'participacao'>) {
  const etapa = useEtapa({ casoId, etapa: 'participacao', inicial, aoSalvar, irPara })
  const { valores, mudar, erros, salvar } = etapa

  return (
    <MolduraDaEtapa
      {...etapa}
      numero={numero}
      total={total}
      titulo={titulo}
      icone={UsersRoundIcon}
      orientacao="Finalize registrando a participação da pessoa e da família, observações adicionais e confirme os dados para envio da solicitação."
      acaoFinal={<EnviarSolicitacao casoId={casoId} antesDeAbrir={() => salvar({ tipo: 'rascunho' })} />}
    >
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <EscolhaDeParticipacao
          campo="participacaoDaPessoa"
          rotulo="Participação da pessoa (usuário[a])"
          pergunta="A pessoa foi informada sobre a solicitação e concorda com a discussão do caso no matriciamento?"
          valor={valores.participacaoDaPessoa}
          erro={erros.participacaoDaPessoa}
          aoMudar={(valor) => mudar('participacaoDaPessoa', valor)}
        />
        <EscolhaDeParticipacao
          campo="participacaoDaFamilia"
          rotulo="Participação da família ou responsável"
          pergunta="A família ou responsável foi envolvida na construção desta solicitação?"
          valor={valores.participacaoDaFamilia}
          erro={erros.participacaoDaFamilia}
          aoMudar={(valor) => mudar('participacaoDaFamilia', valor)}
        />
        <CartaoDeTexto
          id="observacoes"
          icone={MessageCircleIcon}
          rotulo="Observações adicionais"
          ajuda="Informações complementares relevantes (ex.: demandas urgentes, articulações necessárias, riscos etc.)."
          valor={valores.observacoes}
          limite={limites.texto}
          erro={erros.observacoes}
          aoMudar={(valor) => mudar('observacoes', valor)}
        />
        <AnexosDaSolicitacao
          casoId={casoId}
          categoria="OUTRO"
          icone={PaperclipIcon}
          titulo="Anexos"
          descricao="Anexe documentos que possam apoiar a discussão do caso (ex.: relatórios, evolução, exames, PTS, genograma, ecomapa etc.)."
          rotuloDoBotao="Anexar arquivo"
          aoAnexar={aoSalvar}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
        <div className="flex min-w-0 gap-3">
          <ClipboardCheckIcon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
          <div>
            <h3 className="text-lg font-bold">Revisar solicitação</h3>
            <p className="text-sm text-muted-foreground">
              Confira as informações registradas nas etapas anteriores antes de enviar.
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={() => salvar({ tipo: 'sair', destino: 'resumo' })}>
          <EyeIcon aria-hidden="true" />
          Visualizar resumo da solicitação
        </Button>
      </div>

      <div className="space-y-1.5 rounded-xl border bg-accent p-4">
        <div className="flex items-start gap-3">
          <Checkbox
            id="confirmacao"
            checked={valores.confirmacao}
            className="mt-0.5 size-5 bg-background"
            aria-required
            aria-invalid={erros.confirmacao ? true : undefined}
            aria-describedby={erros.confirmacao ? 'confirmacao-erro' : undefined}
            onCheckedChange={(marcada) => mudar('confirmacao', marcada === true)}
          />
          <Label htmlFor="confirmacao" className="block text-sm font-normal text-accent-foreground">
            <strong>Confirmo</strong> que as informações registradas são verdadeiras e autorizo o compartilhamento deste
            caso com a equipe matriciadora (CAPS, eCR ou outro serviço indicado), para fins de apoio matricial,
            conforme os fluxos da rede.
            <Obrigatorio />
          </Label>
        </div>
        <ErroDoCampo id="confirmacao-erro" mensagem={erros.confirmacao} />
      </div>
    </MolduraDaEtapa>
  )
}

function EscolhaDeParticipacao({
  campo,
  rotulo,
  pergunta,
  valor,
  erro,
  aoMudar,
}: {
  campo: keyof Pick<ParticipacaoEEnvio, 'participacaoDaPessoa' | 'participacaoDaFamilia'>
  rotulo: string
  pergunta: string
  valor: Participacao | null
  erro?: string
  aoMudar: (valor: Participacao) => void
}) {
  return (
    <fieldset
      aria-describedby={descritoPor(`${campo}-pergunta`, erro && `${campo}-erro`)}
      className="min-w-0 space-y-3 rounded-xl border p-4"
    >
      <legend className="flex items-center gap-2 px-1 text-base font-semibold">
        <UsersRoundIcon aria-hidden="true" className="size-6 shrink-0 text-primary" />
        <span>
          {rotulo}
          <Obrigatorio />
        </span>
      </legend>
      <p id={`${campo}-pergunta`} className="text-sm">
        {pergunta}
      </p>
      <RadioGroup
        value={valor ?? ''}
        aria-required
        aria-invalid={erro ? true : undefined}
        onValueChange={(escolhido) => aoMudar(escolhido as Participacao)}
        className="flex flex-wrap gap-x-8 gap-y-3"
      >
        {PARTICIPACOES.map((opcao) => (
          <div key={opcao.valor} className="flex items-center gap-2">
            <RadioGroupItem id={`${campo}-${opcao.valor}`} value={opcao.valor} />
            <Label htmlFor={`${campo}-${opcao.valor}`} className="text-base font-normal">
              {opcao.rotulo}
            </Label>
          </div>
        ))}
      </RadioGroup>
      <ErroDoCampo id={`${campo}-erro`} mensagem={erro} />
    </fieldset>
  )
}
