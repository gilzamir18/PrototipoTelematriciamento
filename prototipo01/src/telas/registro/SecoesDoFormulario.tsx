import { LinkIcon, PaperclipIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { RegistroParaLeitura, SecaoDoRegistro, SecoesDoRegistro } from '@/servico/registro/area'
import { descritoPor, ErroDoCampo, Obrigatorio, TextoComContador } from '@/telas/solicitacao/campos'
import {
  CONSTRUIR_PTS,
  FORMAS,
  NOVO_MATRICIAMENTO,
  RESPONSAVEIS,
  SIM_OU_NAO,
  tamanhoDoArquivo,
  TIPOS_DE_ACAO,
} from './rotulos'

type Mudar = <S extends SecaoDoRegistro>(secao: S, dados: Partial<SecoesDoRegistro[S]>) => void

interface Props {
  secao: SecaoDoRegistro
  valores: SecoesDoRegistro
  /** Campos recusados no último "Salvar rascunho", com a chave do serviço (`discussao.sintese`…). */
  erros: Record<string, string>
  dataDaReuniao: string
  limites: RegistroParaLeitura['limites']
  mudar: Mudar
}

/** Os campos da seção ativa do Registro do encontro (págs. 24–28). Nenhuma regra de negócio aqui. */
export function SecaoDoFormulario(props: Props) {
  switch (props.secao) {
    case 'discussao':
      return <Discussao {...props} />
    case 'apoio':
      return <Apoio {...props} />
    case 'encaminhamentos':
      return <Encaminhamentos {...props} />
    case 'participacao':
      return <Participacao {...props} />
    case 'proximosPassos':
      return (
        <TextoComContador
          id="registro-proximos-passos"
          rotulo="Próximos passos"
          ajuda="O que fica combinado para depois do encontro (opcional)."
          valor={props.valores.proximosPassos.texto}
          limite={props.limites.proximosPassos}
          erro={props.erros['proximosPassos.texto']}
          placeholder="Ex.: rever o caso em 30 dias, construir o PTS com a família…"
          aoMudar={(texto) => props.mudar('proximosPassos', { texto })}
        />
      )
    case 'encerramento':
      return <Encerramento {...props} />
  }
}

function Discussao({ valores, erros, limites, mudar }: Props) {
  return (
    <div className="space-y-4">
      <TextoComContador
        id="registro-sintese"
        rotulo="Síntese da situação discutida no encontro"
        obrigatorio
        valor={valores.discussao.sintese}
        limite={limites.sintese}
        erro={erros['discussao.sintese']}
        placeholder="Registre os principais pontos da discussão do caso, incluindo análise clínica, psicossocial e do contexto do cuidado."
        aoMudar={(sintese) => mudar('discussao', { sintese })}
      />
      <TextoComContador
        id="registro-consensos"
        rotulo="Principais consensos e definições da equipe"
        obrigatorio
        valor={valores.discussao.consensos}
        limite={limites.consensos}
        erro={erros['discussao.consensos']}
        placeholder="Descreva os consensos, condutas e orientações acordadas no matriciamento."
        aoMudar={(consensos) => mudar('discussao', { consensos })}
      />
    </div>
  )
}

/** Um grupo de opções exclusivas (Sim/Não…), com o `*` e a mensagem de erro. */
function Escolha<V extends string>({
  id,
  rotulo,
  opcoes,
  valor,
  erro,
  aoMudar,
}: {
  id: string
  rotulo: string
  opcoes: { valor: V; rotulo: string }[]
  valor: V | null
  erro?: string
  aoMudar: (valor: V) => void
}) {
  return (
    <fieldset aria-describedby={erro ? `${id}-erro` : undefined} className="min-w-0 space-y-3">
      <legend className="text-base font-semibold">
        {rotulo}
        <Obrigatorio />
      </legend>
      <RadioGroup
        value={valor ?? ''}
        aria-required
        aria-invalid={erro ? true : undefined}
        onValueChange={(escolhido) => aoMudar(escolhido as V)}
        className="gap-3"
      >
        {opcoes.map((opcao) => (
          <div key={opcao.valor} className="flex items-center gap-2">
            <RadioGroupItem id={`${id}-${opcao.valor}`} value={opcao.valor} />
            <Label htmlFor={`${id}-${opcao.valor}`} className="text-base font-normal">
              {opcao.rotulo}
            </Label>
          </div>
        ))}
      </RadioGroup>
      <ErroDoCampo id={`${id}-erro`} mensagem={erro} />
    </fieldset>
  )
}

/** Uma caixa de marcar com o rótulo ao lado. */
function Marcacao({ id, rotulo, marcada, aoMudar }: { id: string; rotulo: ReactNode; marcada: boolean; aoMudar: (marcada: boolean) => void }) {
  return (
    <div className="flex items-start gap-2">
      <Checkbox id={id} checked={marcada} className="mt-0.5" onCheckedChange={(valor) => aoMudar(valor === true)} />
      <Label htmlFor={id} className="text-base leading-snug font-normal">
        {rotulo}
      </Label>
    </div>
  )
}

function alternar<V>(lista: V[], valor: V, marcada: boolean): V[] {
  return marcada ? [...lista, valor] : lista.filter((item) => item !== valor)
}

function Apoio({ valores, erros, limites, mudar }: Props) {
  const { apoio } = valores
  const [link, setLink] = useState('')
  const arquivo = useRef<HTMLInputElement>(null)
  const errosDosMateriais = Object.entries(erros).filter(([chave]) => chave.startsWith('apoio.materiais'))

  return (
    <div className="space-y-5">
      <p className="text-muted-foreground">
        Registre as ações de apoio, orientações, momentos formativos ou necessidades de aprendizado identificadas no encontro.
      </p>
      <TextoComContador
        id="registro-acoes"
        rotulo="Ações discutidas / pactuadas"
        valor={apoio.acoes}
        limite={limites.acoes}
        erro={erros['apoio.acoes']}
        placeholder="Descreva as ações de apoio técnico-pedagógico, temas de educação permanente, materiais sugeridos ou outras estratégias formativas."
        aoMudar={(acoes) => mudar('apoio', { acoes })}
      />

      <fieldset className="min-w-0 space-y-3">
        <legend className="text-base font-semibold">Tipo de ação</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {TIPOS_DE_ACAO.map((tipo) => (
            <Marcacao
              key={tipo.valor}
              id={`registro-tipo-${tipo.valor}`}
              rotulo={tipo.rotulo}
              marcada={apoio.tiposDeAcao.includes(tipo.valor)}
              aoMudar={(marcada) =>
                mudar('apoio', {
                  tiposDeAcao: alternar(apoio.tiposDeAcao, tipo.valor, marcada),
                  ...(tipo.valor === 'OUTRO' && !marcada ? { outroTipo: '' } : {}),
                })
              }
            />
          ))}
        </div>
        {apoio.tiposDeAcao.includes('OUTRO') && (
          <div className="space-y-1.5">
            <Label htmlFor="registro-outro-tipo" className="text-base font-semibold">
              Especifique o outro tipo de ação
            </Label>
            <Input
              id="registro-outro-tipo"
              value={apoio.outroTipo}
              maxLength={limites.outroTipo}
              className="bg-background"
              aria-invalid={erros['apoio.outroTipo'] ? true : undefined}
              aria-describedby={erros['apoio.outroTipo'] ? 'registro-outro-tipo-erro' : undefined}
              onChange={(evento) => mudar('apoio', { outroTipo: evento.target.value })}
            />
            <ErroDoCampo id="registro-outro-tipo-erro" mensagem={erros['apoio.outroTipo']} />
          </div>
        )}
      </fieldset>

      <fieldset className="min-w-0 space-y-3">
        <legend className="text-base font-semibold">
          Materiais / recursos sugeridos <span className="font-normal">(opcional)</span>
        </legend>
        <p id="registro-materiais-ajuda" className="text-sm text-muted-foreground">
          PDF, DOC, PPT, vídeo ou link (até 10 MB).
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="registro-material-arquivo" className="font-semibold">
              <PaperclipIcon aria-hidden="true" className="size-4" />
              Anexar material
            </Label>
            <Input
              ref={arquivo}
              id="registro-material-arquivo"
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.mp4,.webm,.mov"
              aria-describedby="registro-materiais-ajuda"
              className="h-auto max-w-full bg-background py-1.5"
              onChange={(evento) => {
                const escolhido = evento.target.files?.[0]
                if (!escolhido) return
                mudar('apoio', {
                  materiais: [...apoio.materiais, { tipo: 'ARQUIVO', nome: escolhido.name, formato: escolhido.type, tamanho: escolhido.size }],
                })
                if (arquivo.current) arquivo.current.value = ''
              }}
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="registro-material-link" className="font-semibold">
              <LinkIcon aria-hidden="true" className="size-4" />
              Link do material
            </Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id="registro-material-link"
                type="url"
                value={link}
                maxLength={limites.link}
                placeholder="https://"
                className="min-w-0 flex-1 basis-48 bg-background"
                onChange={(evento) => setLink(evento.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                disabled={!link.trim()}
                onClick={() => {
                  mudar('apoio', { materiais: [...apoio.materiais, { tipo: 'LINK', url: link.trim() }] })
                  setLink('')
                }}
              >
                <PlusIcon aria-hidden="true" />
                Adicionar link
              </Button>
            </div>
          </div>
        </div>
        {apoio.materiais.length > 0 && (
          <ul aria-label="Materiais sugeridos" className="divide-y rounded-lg border">
            {apoio.materiais.map((material, posicao) => {
              const nome = material.tipo === 'LINK' ? material.url : material.nome
              const erro = erros[`apoio.materiais.${posicao}`]
              return (
                <li key={`${posicao}-${nome}`} className="flex flex-wrap items-center justify-between gap-2 p-2">
                  <span className="flex min-w-0 items-center gap-2 break-all">
                    {material.tipo === 'LINK' ? (
                      <LinkIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    ) : (
                      <PaperclipIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    )}
                    {nome}
                    {material.tipo === 'ARQUIVO' && ` (${tamanhoDoArquivo(material.tamanho)})`}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remover ${nome}`}
                    onClick={() => mudar('apoio', { materiais: apoio.materiais.filter((_, outra) => outra !== posicao) })}
                  >
                    <Trash2Icon aria-hidden="true" />
                    Remover
                  </Button>
                  {erro && <p className="w-full text-sm font-medium text-destructive">{erro}</p>}
                </li>
              )
            })}
          </ul>
        )}
        {errosDosMateriais.length > 0 && apoio.materiais.length === 0 && (
          <ErroDoCampo id="registro-materiais-erro" mensagem={errosDosMateriais[0][1]} />
        )}
      </fieldset>
    </div>
  )
}

function Encaminhamentos({ valores, erros, dataDaReuniao, limites, mudar }: Props) {
  const { encaminhamentos } = valores
  const { itens, validacao } = encaminhamentos
  const proxima = useRef(itens.length)
  const [chaves, setChaves] = useState(() => itens.map((_, posicao) => posicao))

  function adicionar() {
    mudar('encaminhamentos', { itens: [...itens, { responsavel: null, acao: '', prazo: null }] })
    setChaves((atuais) => [...atuais, proxima.current++])
    const posicao = itens.length
    requestAnimationFrame(() => document.getElementById(`registro-encaminhamento-${posicao}-responsavel`)?.focus())
  }

  function remover(posicao: number) {
    mudar('encaminhamentos', { itens: itens.filter((_, outro) => outro !== posicao) })
    setChaves((atuais) => atuais.filter((_, outra) => outra !== posicao))
    requestAnimationFrame(() => document.getElementById('registro-adicionar-encaminhamento')?.focus())
  }

  function mudarItem(posicao: number, dados: Partial<(typeof itens)[number]>) {
    mudar('encaminhamentos', { itens: itens.map((item, outro) => (outro === posicao ? { ...item, ...dados } : item)) })
  }

  return (
    <div className="space-y-5">
      <h4 className="text-lg font-bold">Encaminhamentos pactuados e corresponsabilidades</h4>
      {itens.length === 0 && (
        <p className="rounded-lg bg-muted p-3">
          Nenhum Encaminhamento ainda. Inclua pelo menos um, com responsável, ação pactuada e prazo.
        </p>
      )}
      <ErroDoCampo id="registro-encaminhamentos-erro" mensagem={erros['encaminhamentos.itens']} />
      <ol className="space-y-3">
        {itens.map((item, posicao) => {
          const id = `registro-encaminhamento-${posicao}`
          const erro = (campo: string) => erros[`encaminhamentos.itens.${posicao}.${campo}`]
          return (
            <li key={chaves[posicao] ?? posicao}>
              <fieldset className="grid min-w-0 gap-3 rounded-xl border p-3 sm:grid-cols-[12rem_minmax(0,1fr)_10rem_auto] sm:items-start">
                <legend className="px-1 font-semibold">Encaminhamento {posicao + 1}</legend>
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-responsavel`}>
                    <span>
                      Responsável
                      <Obrigatorio />
                    </span>
                  </Label>
                  <NativeSelect
                    id={`${id}-responsavel`}
                    value={item.responsavel ?? ''}
                    className="w-full"
                    aria-required
                    aria-invalid={erro('responsavel') ? true : undefined}
                    aria-describedby={erro('responsavel') ? `${id}-responsavel-erro` : undefined}
                    onChange={(evento) => mudarItem(posicao, { responsavel: (evento.target.value || null) as typeof item.responsavel })}
                  >
                    <NativeSelectOption value="">Escolha</NativeSelectOption>
                    {RESPONSAVEIS.map((opcao) => (
                      <NativeSelectOption key={opcao.valor} value={opcao.valor}>
                        {opcao.rotulo}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <ErroDoCampo id={`${id}-responsavel-erro`} mensagem={erro('responsavel')} />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor={`${id}-acao`}>
                    <span>
                      Encaminhamento / ação pactuada
                      <Obrigatorio />
                    </span>
                  </Label>
                  <Input
                    id={`${id}-acao`}
                    value={item.acao}
                    maxLength={limites.acaoDoEncaminhamento}
                    className="bg-background"
                    aria-required
                    aria-invalid={erro('acao') ? true : undefined}
                    aria-describedby={erro('acao') ? `${id}-acao-erro` : undefined}
                    onChange={(evento) => mudarItem(posicao, { acao: evento.target.value })}
                  />
                  <ErroDoCampo id={`${id}-acao-erro`} mensagem={erro('acao')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-prazo`}>
                    <span>
                      Prazo
                      <Obrigatorio />
                    </span>
                  </Label>
                  <Input
                    id={`${id}-prazo`}
                    type="date"
                    min={dataDaReuniao}
                    value={item.prazo ?? ''}
                    className="bg-background"
                    aria-required
                    aria-invalid={erro('prazo') ? true : undefined}
                    aria-describedby={erro('prazo') ? `${id}-prazo-erro` : undefined}
                    onChange={(evento) => mudarItem(posicao, { prazo: evento.target.value || null })}
                  />
                  <ErroDoCampo id={`${id}-prazo-erro`} mensagem={erro('prazo')} />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  className="self-end"
                  aria-label={`Remover o Encaminhamento ${posicao + 1}`}
                  onClick={() => remover(posicao)}
                >
                  <Trash2Icon aria-hidden="true" />
                  <span className="sm:sr-only">Remover</span>
                </Button>
              </fieldset>
            </li>
          )
        })}
      </ol>
      <Button id="registro-adicionar-encaminhamento" type="button" variant="outline" onClick={adicionar}>
        <PlusIcon aria-hidden="true" />
        Adicionar encaminhamento
      </Button>

      <div className="grid gap-5 border-t pt-4 md:grid-cols-2">
        <Escolha
          id="registro-compartilhado"
          rotulo="O encaminhamento foi compartilhado/validado com o usuário?"
          opcoes={SIM_OU_NAO}
          valor={encaminhamentos.compartilhadoComUsuario}
          erro={erros['encaminhamentos.compartilhadoComUsuario']}
          aoMudar={(compartilhadoComUsuario) =>
            mudar('encaminhamentos', {
              compartilhadoComUsuario,
              ...(compartilhadoComUsuario === 'NAO' ? { validacao: { usuario: false, familia: false, outro: null } } : {}),
            })
          }
        />
        {encaminhamentos.compartilhadoComUsuario === 'SIM' && (
          <fieldset className="min-w-0 space-y-3">
            <legend className="text-base font-semibold">
              Quem participou da validação?
              <Obrigatorio />
            </legend>
            <Marcacao
              id="registro-validacao-usuario"
              rotulo="Usuário"
              marcada={validacao.usuario}
              aoMudar={(usuario) => mudar('encaminhamentos', { validacao: { ...validacao, usuario } })}
            />
            <Marcacao
              id="registro-validacao-familia"
              rotulo="Familiar/ responsável"
              marcada={validacao.familia}
              aoMudar={(familia) => mudar('encaminhamentos', { validacao: { ...validacao, familia } })}
            />
            <Marcacao
              id="registro-validacao-outro"
              rotulo="Outro"
              marcada={validacao.outro !== null}
              aoMudar={(marcada) => mudar('encaminhamentos', { validacao: { ...validacao, outro: marcada ? '' : null } })}
            />
            {validacao.outro !== null && (
              <div className="space-y-1.5">
                <Label htmlFor="registro-validacao-outro-texto">Especifique quem</Label>
                <Input
                  id="registro-validacao-outro-texto"
                  value={validacao.outro}
                  maxLength={limites.outroNaValidacao}
                  className="bg-background"
                  aria-invalid={erros['encaminhamentos.validacao.outro'] ? true : undefined}
                  aria-describedby={descritoPor(erros['encaminhamentos.validacao.outro'] && 'registro-validacao-outro-erro')}
                  onChange={(evento) => mudar('encaminhamentos', { validacao: { ...validacao, outro: evento.target.value } })}
                />
                <ErroDoCampo id="registro-validacao-outro-erro" mensagem={erros['encaminhamentos.validacao.outro']} />
              </div>
            )}
          </fieldset>
        )}
      </div>
    </div>
  )
}

function Participacao({ valores, erros, limites, mudar }: Props) {
  const { participacao } = valores
  return (
    <div className="space-y-5">
      <p className="text-muted-foreground">Registre a forma de participação do usuário no encontro e as principais contribuições.</p>
      <div className="grid gap-5 md:grid-cols-2">
        <Escolha
          id="registro-participou"
          rotulo="O usuário participou do telematriciamento?"
          opcoes={SIM_OU_NAO}
          valor={participacao.participou}
          erro={erros['participacao.participou']}
          aoMudar={(participou) => mudar('participacao', { participou })}
        />
        <fieldset className="min-w-0 space-y-3">
          <legend className="text-base font-semibold">
            Forma de participação
            <Obrigatorio />
          </legend>
          {FORMAS.map((forma) => (
            <Marcacao
              key={forma.valor}
              id={`registro-forma-${forma.valor}`}
              rotulo={forma.rotulo}
              marcada={participacao.formas.includes(forma.valor)}
              aoMudar={(marcada) => mudar('participacao', { formas: alternar(participacao.formas, forma.valor, marcada) })}
            />
          ))}
        </fieldset>
      </div>
      <TextoComContador
        id="registro-contribuicoes"
        rotulo="Principais contribuições do usuário"
        obrigatorio
        valor={participacao.contribuicoes}
        limite={limites.contribuicoes}
        erro={erros['participacao.contribuicoes']}
        placeholder="Registre as percepções, necessidades, expectativas, acordos ou outras contribuições relevantes do usuário para o plano de cuidado."
        aoMudar={(contribuicoes) => mudar('participacao', { contribuicoes })}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <Escolha
          id="registro-pactuacao"
          rotulo="Houve pactuação de condutas com o usuário?"
          opcoes={SIM_OU_NAO}
          valor={participacao.pactuacao}
          erro={erros['participacao.pactuacao']}
          aoMudar={(pactuacao) => mudar('participacao', { pactuacao })}
        />
        <TextoComContador
          id="registro-observacoes"
          rotulo="Observações (opcional)"
          valor={participacao.observacoes}
          limite={limites.observacoes}
          erro={erros['participacao.observacoes']}
          placeholder="Ex.: dúvidas, pendências, necessidade de novo contato, entre outros."
          aoMudar={(observacoes) => mudar('participacao', { observacoes })}
        />
      </div>
    </div>
  )
}

function Encerramento({ valores, erros, mudar }: Props) {
  return (
    <div className="space-y-5">
      <h4 className="text-lg font-bold">Finalizar matriciamento</h4>
      <Escolha
        id="registro-construir-pts"
        rotulo="Deseja construir um Projeto Terapêutico Singular (PTS) para este caso?"
        opcoes={CONSTRUIR_PTS}
        valor={valores.encerramento.construirPts}
        erro={erros['encerramento.construirPts']}
        aoMudar={(construirPts) => mudar('encerramento', { construirPts })}
      />
      <Escolha
        id="registro-novo-matriciamento"
        rotulo="Agendar novo matriciamento?"
        opcoes={NOVO_MATRICIAMENTO}
        valor={valores.encerramento.novoMatriciamento}
        erro={erros['encerramento.novoMatriciamento']}
        aoMudar={(novoMatriciamento) => mudar('encerramento', { novoMatriciamento })}
      />
    </div>
  )
}
