import { ArrowLeftIcon, CircleAlertIcon, CircleCheckIcon, EyeIcon, PencilIcon, SendIcon } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { AnexoListado, CategoriaDoAnexo } from '@/servico/anexo/area'
import type { OpcoesDaSolicitacao, SolicitacaoAberta } from '@/servico/caso/area'
import { AvisoCasoDeOrigem } from '@/telas/caso/VinculosDoCaso'
import { formatarData, formatarInstante } from './formato'
import { NATUREZAS, NECESSIDADES, PARTICIPACOES, RISCOS, rotuloDe } from './rotulos'

type Linha = [rotulo: string, valor: string]

/**
 * "Visualizar resumo da solicitação" (pág. 16; US 52): a Solicitação inteira numa tela, etapa por
 * etapa, com o que ainda falta em cada uma (vindo do serviço) e o atalho para editá-la. Depois do
 * Envio, é a Solicitação só para leitura, com o protocolo (US 63, 64).
 */
export function TelaResumoDaSolicitacao() {
  const { id = '' } = useParams()
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const opcoes = servico.caso.opcoesDaSolicitacao(sessao)
  if (!opcoes.ok) return <ErroDoServico erro={opcoes.erro} />
  const aberta = servico.caso.abrirSolicitacao(sessao, id)
  if (!aberta.ok) return <ErroDoServico erro={aberta.erro} />
  const solicitacao = aberta.dados
  const anexos = servico.anexo.anexosDoCaso(sessao, id)
  if (!anexos.ok) return <ErroDoServico erro={anexos.erro} />
  const secoes = linhasPorEtapa(solicitacao, opcoes.dados, anexos.dados)
  const total = solicitacao.etapas.length
  const rascunho = solicitacao.estado === 'RASCUNHO'
  const equipe = opcoes.dados.servicosMatriciadores.find((e) => e.id === solicitacao.identificacao.equipeId)

  return (
    <div className="space-y-6">
      <header className="flex items-start gap-3">
        <EyeIcon aria-hidden="true" className="mt-1 size-9 shrink-0 text-primary" />
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-bold text-primary sm:text-3xl">Resumo da solicitação</h1>
          <p className="text-muted-foreground">
            {rascunho
              ? `Confira as informações registradas nas ${total} etapas antes de enviar.`
              : 'Solicitação enviada: só para leitura.'}
          </p>
          <p className="text-sm text-muted-foreground">
            {solicitacao.protocolo && `Protocolo ${solicitacao.protocolo} · `}
            {solicitacao.rotuloDoEstado} · última alteração em {formatarInstante(solicitacao.alteradoEm)} por{' '}
            {solicitacao.alteradoPor}
          </p>
        </div>
      </header>

      {solicitacao.casoDeOrigem && <AvisoCasoDeOrigem casoDeOrigem={solicitacao.casoDeOrigem} />}

      {!rascunho && (
        <Alert className="border-success bg-success-soft text-success-soft-foreground">
          <SendIcon aria-hidden="true" />
          <AlertTitle>
            Solicitação enviada{equipe ? ` ao ${equipe.nome}` : ''} com o protocolo {solicitacao.protocolo}.
          </AlertTitle>
          <AlertDescription className="text-success-soft-foreground">
            Ela agora é só para leitura. Cite o protocolo nas conversas com a Equipe de matriciamento.
          </AlertDescription>
        </Alert>
      )}

      {solicitacao.etapas.map((etapa, posicao) => {
        const pendencias = Object.values(etapa.pendencias)
        const tituloId = `resumo-etapa-${etapa.numero}`
        return (
          <section key={etapa.numero} aria-labelledby={tituloId} className="overflow-hidden rounded-2xl border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 bg-accent px-4 py-3 sm:px-6">
              <h2 id={tituloId} className="text-xl font-bold text-accent-foreground">
                {etapa.numero}. {etapa.titulo}
              </h2>
              {etapa.concluida ? (
                <p className="flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-sm font-medium text-success-soft-foreground">
                  <CircleCheckIcon aria-hidden="true" className="size-4" />
                  Etapa concluída
                </p>
              ) : (
                <p className="flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-sm font-medium text-warning-soft-foreground">
                  <CircleAlertIcon aria-hidden="true" className="size-4" />
                  {pendencias.length === 1 ? 'Falta 1 obrigatório' : `Faltam ${pendencias.length} obrigatórios`}
                </p>
              )}
            </header>
            <div className="space-y-4 p-4 sm:p-6">
              {pendencias.length > 0 && (
                <div className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground">
                  <p className="font-semibold">Para enviar, falta:</p>
                  <ul className="list-disc pl-5">
                    {pendencias.map((mensagem) => (
                      <li key={mensagem}>{mensagem}</li>
                    ))}
                  </ul>
                </div>
              )}
              <dl className="grid gap-x-6 gap-y-3 md:grid-cols-2">
                {secoes[posicao].map(([rotulo, valor]) => (
                  <div key={rotulo} className="min-w-0">
                    <dt className="text-sm font-semibold">{rotulo}</dt>
                    <dd className={valor ? 'break-words whitespace-pre-line' : 'text-muted-foreground'}>
                      {valor || 'Não preenchido'}
                    </dd>
                  </div>
                ))}
              </dl>
              {rascunho && (
                <Button asChild variant="outline" size="sm">
                  <Link to={`/solicitacoes/${solicitacao.casoId}${etapa.numero > 1 ? `?etapa=${etapa.numero}` : ''}`}>
                    <PencilIcon aria-hidden="true" />
                    Editar a etapa {etapa.numero}
                    <span className="sr-only">, {etapa.titulo}</span>
                  </Link>
                </Button>
              )}
            </div>
          </section>
        )
      })}

      <Button asChild variant="outline" size="lg">
        <Link to={rascunho ? `/solicitacoes/${solicitacao.casoId}?etapa=${total}` : '/solicitacoes'}>
          <ArrowLeftIcon aria-hidden="true" />
          {rascunho ? `Voltar para a etapa ${total}` : 'Voltar para Solicitações'}
        </Link>
      </Button>
    </div>
  )
}

/** O que cada etapa mostra no resumo, com os rótulos da tela. Só exibição. */
function linhasPorEtapa(s: SolicitacaoAberta, opcoes: OpcoesDaSolicitacao, anexos: AnexoListado[]): Linha[][] {
  const { identificacao: i, contextualizacao: c, historia: h, familiaETerritorio: f, avaliacao: a, participacao: p } = s
  const nomeDe = (lista: { id: string; nome: string }[], valor: string | null) =>
    lista.find((item) => item.id === valor)?.nome ?? ''
  const necessidades = NECESSIDADES.filter((n) => a.necessidadesDeApoio.includes(n.valor)).map((n) =>
    n.valor === 'OUTRA' ? `Outra: ${a.outraNecessidade}` : n.rotulo,
  )
  const nomesDosAnexos = (categoria?: CategoriaDoAnexo) =>
    anexos
      .filter((anexo) => !categoria || anexo.categoria === categoria)
      .map((anexo) => anexo.nome)
      .join('\n')
  return [
    [
      ['Unidade de Saúde (CSF/UBS)', s.ubs.nome],
      ['Equipe solicitante', nomeDe(opcoes.esfs, i.esfId)],
      ['Data da solicitação', i.dataDaSolicitacao ? formatarData(i.dataDaSolicitacao) : ''],
      ['Usuário(a)', s.usuarioSus ? `${s.usuarioSus.nome} (${s.usuarioSus.identificador})` : ''],
      ['CPF/CNS', s.usuarioSus?.cpfCns ?? ''],
      ['Serviço matriciador', nomeDe(opcoes.servicosMatriciadores, i.equipeId)],
      ['Classificação de risco em saúde mental', i.classificacaoDeRisco ? rotuloDe(RISCOS, i.classificacaoDeRisco) : ''],
      [
        'Natureza do apoio solicitado',
        NATUREZAS.filter((n) => i.naturezaDoApoio.includes(n.valor))
          .map((n) => n.rotulo)
          .join('; '),
      ],
      ['Motivo do matriciamento', i.motivo],
    ],
    [
      ['Informações sobre a pessoa', c.pessoa],
      ['Informações sobre a família', c.familia],
      ['Informações sobre o ambiente', c.ambiente],
      ['Problema apresentado: nas palavras da pessoa (usuário[a])', c.problemaNasPalavrasDaPessoa],
      ['Problema apresentado: visão familiar', c.problemaNaVisaoFamiliar],
      ['Problema apresentado: opinião da equipe (profissionais da UBS)', c.problemaNaOpiniaoDaEsf],
    ],
    [
      ['Início do problema', h.inicioDoProblema ? formatarData(h.inicioDoProblema) : ''],
      ['Fator desencadeante', h.fatorDesencadeante],
      ['Manifestações sintomáticas', h.manifestacoesSintomaticas],
      ['Evolução do problema', h.evolucao],
      ['Intervenções biológicas ou psicossociais realizadas', h.intervencoesRealizadas],
      ['Compartilhamento do caso', h.compartilhamento],
    ],
    [
      ['Configuração familiar', f.configuracaoFamiliar],
      ['Rede de apoio', f.redeDeApoio],
      ['Condições do território e ambiente de vida', f.condicoesDoTerritorio],
      ['Fatores de proteção e de risco no território (opcional)', f.fatoresDeProtecaoERisco],
      ['Genograma (opcional)', nomesDosAnexos('GENOGRAMA')],
      ['Ecomapa (opcional)', nomesDosAnexos('ECOMAPA')],
    ],
    [
      ['Análise da equipe sobre o caso', a.visaoDaEsf],
      ['Principais necessidades de apoio da equipe', necessidades.join('; ')],
      ['Objetivos esperados com o apoio matricial', a.objetivos],
      ['Impactos do caso na equipe e no processo de trabalho (opcional)', a.impactos],
      ['Síntese da situação e foco da discussão', a.sintese],
    ],
    [
      ['Participação da pessoa (usuário[a])', p.participacaoDaPessoa ? rotuloDe(PARTICIPACOES, p.participacaoDaPessoa) : ''],
      [
        'Participação da família ou responsável',
        p.participacaoDaFamilia ? rotuloDe(PARTICIPACOES, p.participacaoDaFamilia) : '',
      ],
      ['Observações adicionais', p.observacoes],
      ['Anexos (opcional)', nomesDosAnexos()],
      ['Confirmação de veracidade e autorização de compartilhamento', p.confirmacao ? 'Confirmada' : ''],
    ],
  ]
}
