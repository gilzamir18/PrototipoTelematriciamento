import {
  ClipboardCheckIcon,
  FileTextIcon,
  HouseIcon,
  ListIcon,
  MessageSquareTextIcon,
  PaperclipIcon,
  StethoscopeIcon,
  TargetIcon,
  UsersRoundIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { CasoParaLeitura } from '@/servico/caso/area'
import { formatarData } from '@/telas/solicitacao/formato'
import { NATUREZAS, NECESSIDADES, PARTICIPACOES, rotuloDe } from '@/telas/solicitacao/rotulos'

type Linha = [rotulo: string, valor: string]

export interface AnexosDaAba {
  /** Para o rótulo "Anexos (N)"; `null` quando ainda não se sabe. */
  quantidade: number | null
  conteudo: ReactNode
}

/**
 * A Solicitação de um Caso nas abas da tela do Caso (pág. 18; US 66, 75), só para leitura: Resumo do
 * caso, História e intervenções, Família e território, Avaliação da equipe e Anexos. Serve à UBS e à
 * Equipe de matriciamento: cada tela busca o Caso pela sua operação e passa os Anexos prontos.
 */
export function AbasDaSolicitacao({ caso, anexos }: { caso: CasoParaLeitura; anexos: AnexosDaAba }) {
  const { identificacao: i, contextualizacao: c, historia: h, familiaETerritorio: f, avaliacao: a, participacao: p } =
    caso.solicitacao
  const necessidades = NECESSIDADES.filter((n) => a.necessidadesDeApoio.includes(n.valor)).map((n) =>
    n.valor === 'OUTRA' ? `Outra: ${a.outraNecessidade}` : n.rotulo,
  )
  const natureza = NATUREZAS.filter((n) => i.naturezaDoApoio.includes(n.valor)).map((n) => n.rotulo)
  const participacao = (valor: typeof p.participacaoDaPessoa) => (valor ? rotuloDe(PARTICIPACOES, valor) : '')

  return (
    <Tabs defaultValue="resumo" className="gap-4">
      <TabsList
        aria-label="Partes da Solicitação"
        className="h-auto w-full flex-wrap justify-start gap-1 rounded-xl bg-muted p-1 group-data-horizontal/tabs:h-auto"
      >
        <Aba valor="resumo" icone={<FileTextIcon />}>
          Resumo do caso
        </Aba>
        <Aba valor="historia" icone={<ListIcon />}>
          História e intervenções
        </Aba>
        <Aba valor="familia" icone={<UsersRoundIcon />}>
          Família e território
        </Aba>
        <Aba valor="avaliacao" icone={<ClipboardCheckIcon />}>
          Avaliação da equipe
        </Aba>
        <Aba valor="anexos" icone={<PaperclipIcon />}>
          Anexos{anexos.quantidade === null ? '' : ` (${anexos.quantidade})`}
        </Aba>
      </TabsList>

      <TabsContent value="resumo" className="text-base">
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
            <Bloco icone={<TargetIcon />} titulo="Problema apresentado">
              <Campos
                linhas={[
                  ['Motivo do matriciamento', i.motivo],
                  ['Nas palavras da pessoa (usuário[a])', c.problemaNasPalavrasDaPessoa],
                  ['Visão familiar', c.problemaNaVisaoFamiliar],
                  ['Opinião da equipe (profissionais da UBS)', c.problemaNaOpiniaoDaEsf],
                ]}
              />
            </Bloco>
            <Bloco icone={<StethoscopeIcon />} titulo="Histórico e intervenções já realizadas">
              <Texto valor={h.intervencoesRealizadas} />
            </Bloco>
            <Bloco icone={<HouseIcon />} titulo="Família e território">
              <Texto valor={[f.configuracaoFamiliar, f.redeDeApoio].filter(Boolean).join(' ')} />
            </Bloco>
            <Bloco icone={<ClipboardCheckIcon />} titulo="Principais necessidades de apoio da equipe">
              {necessidades.length === 0 ? (
                <Texto valor="" />
              ) : (
                <ul className="list-disc pl-5">
                  {necessidades.map((necessidade) => (
                    <li key={necessidade}>{necessidade}</li>
                  ))}
                </ul>
              )}
            </Bloco>
          </div>
          <div className="space-y-4">
            <Lateral icone={<MessageSquareTextIcon />} titulo="Síntese da equipe da UBS">
              <Texto valor={a.sintese} />
            </Lateral>
            <Lateral icone={<UsersRoundIcon />} titulo="Participação no matriciamento">
              <Campos
                linhas={[
                  ['Participação do usuário(a)', participacao(p.participacaoDaPessoa)],
                  ['Participação da família/responsável', participacao(p.participacaoDaFamilia)],
                  ['Observações adicionais', p.observacoes],
                ]}
                umaColuna
              />
            </Lateral>
            <Lateral icone={<FileTextIcon />} titulo="Dados da Solicitação">
              <Campos
                linhas={[
                  ['Equipe solicitante', caso.esf?.nome ?? ''],
                  ['Serviço matriciador', caso.equipe?.nome ?? ''],
                  ['Natureza do apoio solicitado', natureza.join('; ')],
                ]}
                umaColuna
              />
            </Lateral>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="historia" className="text-base">
        <Painel>
          <Bloco titulo="Contextualização do caso">
            <Campos
              linhas={[
                ['Informações sobre a pessoa', c.pessoa],
                ['Informações sobre a família', c.familia],
                ['Informações sobre o ambiente', c.ambiente],
              ]}
            />
          </Bloco>
          <Bloco titulo="História e intervenções">
            <Campos
              linhas={[
                ['Início do problema', h.inicioDoProblema ? formatarData(h.inicioDoProblema) : ''],
                ['Fator desencadeante', h.fatorDesencadeante],
                ['Manifestações sintomáticas', h.manifestacoesSintomaticas],
                ['Evolução do problema', h.evolucao],
                ['Intervenções biológicas ou psicossociais realizadas', h.intervencoesRealizadas],
                ['Compartilhamento do caso', h.compartilhamento],
              ]}
            />
          </Bloco>
        </Painel>
      </TabsContent>

      <TabsContent value="familia" className="text-base">
        <Painel>
          <Bloco titulo="Família e território">
            <Campos
              linhas={[
                ['Configuração familiar', f.configuracaoFamiliar],
                ['Rede de apoio', f.redeDeApoio],
                ['Condições do território e ambiente de vida', f.condicoesDoTerritorio],
                ['Fatores de proteção e de risco no território', f.fatoresDeProtecaoERisco],
              ]}
            />
          </Bloco>
        </Painel>
      </TabsContent>

      <TabsContent value="avaliacao" className="text-base">
        <Painel>
          <Bloco titulo="Avaliação da equipe (eSF)">
            <Campos
              linhas={[
                ['Análise da equipe sobre o caso', a.visaoDaEsf],
                ['Principais necessidades de apoio da equipe', necessidades.join('; ')],
                ['Objetivos esperados com o apoio matricial', a.objetivos],
                ['Impactos do caso na equipe e no processo de trabalho', a.impactos],
                ['Síntese da situação e foco da discussão', a.sintese],
              ]}
            />
          </Bloco>
        </Painel>
      </TabsContent>

      <TabsContent value="anexos" className="text-base">
        <Painel>
          <Bloco icone={<PaperclipIcon />} titulo="Anexos">
            {anexos.conteudo}
          </Bloco>
        </Painel>
      </TabsContent>
    </Tabs>
  )
}

function Aba({ valor, icone, children }: { valor: string; icone: ReactNode; children: ReactNode }) {
  return (
    <TabsTrigger
      value={valor}
      className="h-auto flex-none px-3 py-2 text-sm text-muted-foreground transition-none! data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
    >
      <span aria-hidden="true">{icone}</span>
      {children}
    </TabsTrigger>
  )
}

function Painel({ children }: { children: ReactNode }) {
  return <div className="space-y-6 rounded-xl border bg-card p-4 sm:p-6">{children}</div>
}

function Bloco({ icone, titulo, children }: { icone?: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-lg font-bold text-primary">
        {icone && (
          <span aria-hidden="true" className="[&_svg]:size-5">
            {icone}
          </span>
        )}
        {titulo}
      </h2>
      {children}
    </section>
  )
}

function Lateral({ icone, titulo, children }: { icone: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-xl border bg-accent p-4 text-accent-foreground">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <span aria-hidden="true" className="[&_svg]:size-5">
          {icone}
        </span>
        {titulo}
      </h2>
      {children}
    </section>
  )
}

function Texto({ valor }: { valor: string }) {
  return valor ? <p className="break-words whitespace-pre-line">{valor}</p> : <p className="italic">Não preenchido</p>
}

function Campos({ linhas, umaColuna = false }: { linhas: Linha[]; umaColuna?: boolean }) {
  return (
    <dl className={`grid gap-x-6 gap-y-3 ${umaColuna ? '' : 'md:grid-cols-2'}`}>
      {linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className="min-w-0">
          <dt className="text-sm font-semibold">{rotulo}</dt>
          <dd className={valor ? 'break-words whitespace-pre-line' : 'italic'}>{valor || 'Não preenchido'}</dd>
        </div>
      ))}
    </dl>
  )
}
