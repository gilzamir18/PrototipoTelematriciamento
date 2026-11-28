import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { CasoDaEquipe } from '@/servico/analise/area'
import { formatarData } from '@/telas/solicitacao/formato'
import { NATUREZAS, NECESSIDADES } from '@/telas/solicitacao/rotulos'

type Linha = [rotulo: string, valor: string]

/**
 * A Solicitação em abas, como a Equipe a lê (pág. 18; US 75). Só exibição: os textos vêm do serviço
 * e os rótulos das opções, de `telas/solicitacao/rotulos.ts`.
 */
export function AbasDaSolicitacao({ caso }: { caso: CasoDaEquipe }) {
  const { identificacao: i, contextualizacao: c, historia: h, familiaETerritorio: f, avaliacao: a } = caso.solicitacao
  const necessidades = NECESSIDADES.filter((n) => a.necessidadesDeApoio.includes(n.valor)).map((n) =>
    n.valor === 'OUTRA' ? `Outra: ${a.outraNecessidade}` : n.rotulo,
  )
  const naturezas = NATUREZAS.filter((n) => i.naturezaDoApoio.includes(n.valor)).map((n) => n.rotulo)

  const abas: { valor: string; rotulo: string; linhas: Linha[]; lista?: [rotulo: string, itens: string[]] }[] = [
    {
      valor: 'resumo',
      rotulo: 'Resumo do caso',
      linhas: [
        ['Problema apresentado', i.motivo],
        ['Natureza do apoio solicitado', naturezas.join('; ')],
        ['Informações sobre a pessoa', c.pessoa],
        ['Informações sobre a família', c.familia],
        ['Informações sobre o ambiente', c.ambiente],
        ['Problema nas palavras da pessoa (usuário[a])', c.problemaNasPalavrasDaPessoa],
        ['Problema na visão familiar', c.problemaNaVisaoFamiliar],
        ['Problema na opinião da equipe (profissionais da UBS)', c.problemaNaOpiniaoDaEsf],
        ['Histórico e intervenções já realizadas', h.intervencoesRealizadas],
        ['Família e território', [f.configuracaoFamiliar, f.redeDeApoio].filter(Boolean).join(' ')],
      ],
      lista: ['Principais necessidades de apoio da equipe', necessidades],
    },
    {
      valor: 'historia',
      rotulo: 'História e intervenções',
      linhas: [
        ['Início do problema', h.inicioDoProblema ? formatarData(h.inicioDoProblema) : ''],
        ['Fator desencadeante', h.fatorDesencadeante],
        ['Manifestações sintomáticas', h.manifestacoesSintomaticas],
        ['Evolução do problema', h.evolucao],
        ['Intervenções biológicas ou psicossociais realizadas', h.intervencoesRealizadas],
        ['Compartilhamento do caso', h.compartilhamento],
      ],
    },
    {
      valor: 'familia',
      rotulo: 'Família e território',
      linhas: [
        ['Configuração familiar', f.configuracaoFamiliar],
        ['Rede de apoio', f.redeDeApoio],
        ['Condições do território e ambiente de vida', f.condicoesDoTerritorio],
        ['Fatores de proteção e de risco no território', f.fatoresDeProtecaoERisco],
      ],
    },
    {
      valor: 'avaliacao',
      rotulo: 'Avaliação da equipe',
      linhas: [
        ['Análise da equipe sobre o caso', a.visaoDaEsf],
        ['Objetivos esperados com o apoio matricial', a.objetivos],
        ['Impactos do caso na equipe e no processo de trabalho', a.impactos],
        ['Síntese da situação e foco da discussão', a.sintese],
      ],
      lista: ['Principais necessidades de apoio da equipe', necessidades],
    },
  ]

  return (
    <Tabs defaultValue="resumo" className="min-w-0">
      <TabsList className="h-auto w-full flex-wrap justify-start gap-1">
        {abas.map((aba) => (
          <TabsTrigger key={aba.valor} value={aba.valor} className="flex-none px-3 py-1.5 data-active:bg-primary data-active:text-primary-foreground">
            {aba.rotulo}
          </TabsTrigger>
        ))}
        <TabsTrigger value="anexos" className="flex-none px-3 py-1.5 data-active:bg-primary data-active:text-primary-foreground">
          Anexos
        </TabsTrigger>
      </TabsList>
      {abas.map((aba) => (
        <TabsContent key={aba.valor} value={aba.valor} className="rounded-xl border p-4 text-base">
          <dl className="space-y-3">
            {aba.linhas.map(([rotulo, valor]) => (
              <div key={rotulo}>
                <dt className="font-semibold">{rotulo}</dt>
                <dd className={valor ? 'break-words whitespace-pre-line' : 'text-muted-foreground'}>{valor || 'Não preenchido'}</dd>
              </div>
            ))}
            {aba.lista && (
              <div>
                <dt className="font-semibold">{aba.lista[0]}</dt>
                <dd>
                  {aba.lista[1].length > 0 ? (
                    <ul className="list-disc pl-5">
                      {aba.lista[1].map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-muted-foreground">Não preenchido</span>
                  )}
                </dd>
              </div>
            )}
          </dl>
        </TabsContent>
      ))}
      <TabsContent value="anexos" className="rounded-xl border p-4 text-base">
        <p className="text-muted-foreground">Os Anexos da Solicitação aparecem aqui.</p>
      </TabsContent>
    </Tabs>
  )
}
