import {
  ArrowRightIcon,
  CircleAlertIcon,
  InfoIcon,
  MessageSquareTextIcon,
  SaveIcon,
  TriangleAlertIcon,
  UserRoundPlusIcon,
  UsersRoundIcon,
  XIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import { CODIGOS, type Erro } from '@/servico'
import type { Identificacao, OpcoesDaSolicitacao } from '@/servico/caso/area'
import type { FichaDoUsuarioSus } from '@/servico/usuario-sus/area'
import { descritoPor, ErroDoCampo, Obrigatorio, TextoComContador } from './campos'
import { DialogoUsuarioSus } from './DialogoUsuarioSus'
import { formatarData, formatarHora } from './formato'

const RISCOS = [
  { valor: 'BAIXO', rotulo: 'Baixo' },
  { valor: 'MEDIO', rotulo: 'Médio' },
  { valor: 'ALTO', rotulo: 'Alto' },
] as const

const NATUREZAS = [
  {
    valor: 'TECNICO_PEDAGOGICO',
    rotulo: 'Apoio técnico-pedagógico',
    detalhe: '(discussão, orientação, qualificação da equipe)',
  },
  {
    valor: 'ASSISTENCIAL',
    rotulo: 'Apoio assistencial',
    detalhe: '(discussão do caso, definição e compartilhamento de condutas)',
  },
] as const

/** Ordem dos campos na tela, para listar as pendências na mesma ordem. */
const ROTULO_DO_CAMPO: Record<string, string> = {
  esfId: 'Equipe solicitante',
  dataDaSolicitacao: 'Data da solicitação',
  usuarioSusId: 'Usuário(a)',
  equipeId: 'Serviço matriciador',
  classificacaoDeRisco: 'Classificação de risco',
  naturezaDoApoio: 'Natureza do apoio',
  motivo: 'Motivo do matriciamento',
}

type Retorno =
  | { tipo: 'salvo'; em: string }
  | { tipo: 'pendencias'; campos: Record<string, string> }
  | { tipo: 'invalido'; mensagem: string; campos: Record<string, string> }

/**
 * Etapa 1 "Identificação e solicitação" (pág. 11; US 33–42, 48–51). Todas as regras (o que falta,
 * o que é inválido, limites) vêm do serviço; a tela só mostra.
 */
export function EtapaIdentificacao({
  casoId,
  opcoes,
  inicial,
  usuarioInicial,
  aoSalvar,
}: {
  casoId: string | null
  opcoes: OpcoesDaSolicitacao
  inicial: Identificacao
  usuarioInicial: FichaDoUsuarioSus | null
  /** Depois de gravar: o id do Caso (novo ou o mesmo) e se deve ir à etapa 2. */
  aoSalvar: (casoId: string, irParaAProxima: boolean) => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const [valores, setValores] = useState<Identificacao>(inicial)
  const [usuario, setUsuario] = useState<FichaDoUsuarioSus | null>(usuarioInicial)
  const [dialogo, setDialogo] = useState<'buscar' | 'alterar' | null>(null)
  const [retorno, setRetorno] = useState<Retorno | null>(null)
  const [erroGrave, setErroGrave] = useState<Erro | null>(null)
  const resumo = useRef<HTMLDivElement>(null)

  if (erroGrave) return <ErroDoServico erro={erroGrave} />

  const mudar = <C extends keyof Identificacao>(campo: C, valor: Identificacao[C]) =>
    setValores((atuais) => ({ ...atuais, [campo]: valor }))

  function salvar(avancar: boolean) {
    const resultado = servico.caso.salvarIdentificacao(sessao, { casoId: casoId ?? undefined, identificacao: valores })
    if (!resultado.ok) {
      if (resultado.erro.codigo !== CODIGOS.CAMPOS_INVALIDOS) return setErroGrave(resultado.erro)
      setRetorno({ tipo: 'invalido', mensagem: resultado.erro.mensagem, campos: resultado.erro.campos ?? {} })
      return requestAnimationFrame(() => resumo.current?.focus())
    }
    const { pendencias } = resultado.dados
    const completa = Object.keys(pendencias).length === 0
    if (avancar && !completa) {
      setRetorno({ tipo: 'pendencias', campos: pendencias })
      requestAnimationFrame(() => resumo.current?.focus())
    } else {
      setRetorno({ tipo: 'salvo', em: resultado.dados.alteradoEm })
    }
    aoSalvar(resultado.dados.casoId, avancar && completa)
  }

  const erros = retorno && retorno.tipo !== 'salvo' ? retorno.campos : {}
  const erroDe = (campo: keyof Identificacao) => erros[campo]
  const invalido = (campo: keyof Identificacao) => (erros[campo] ? true : undefined)
  const descricaoDoErro = (campo: keyof Identificacao) => erros[campo] && `${campo}-erro`

  return (
    <form noValidate onSubmit={(evento) => evento.preventDefault()} className="space-y-6">
      <section aria-labelledby="titulo-etapa" className="overflow-hidden rounded-2xl border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-2 bg-accent px-4 py-3 sm:px-6">
          <h2 id="titulo-etapa" className="flex items-center gap-2 text-xl font-bold text-accent-foreground">
            <UserRoundPlusIcon aria-hidden="true" className="size-6 shrink-0" />
            1. Identificação e solicitação
          </h2>
          <p className="font-medium text-accent-foreground">Etapa 1 de 6</p>
        </header>

        <div className="space-y-6 p-4 sm:p-6">
          <p className="flex gap-2 rounded-lg bg-info-soft px-3 py-2 text-sm text-info-soft-foreground">
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Identifique a equipe, o Usuário(a) e o apoio que a UBS pede. Você pode salvar o rascunho a qualquer momento e
            continuar depois; os campos com * são obrigatórios para enviar.
          </p>

          <div ref={resumo} tabIndex={-1} className="outline-none">
            {retorno?.tipo === 'pendencias' && (
              <Alert variant="destructive">
                <CircleAlertIcon aria-hidden="true" />
                <AlertTitle>Para avançar, preencha:</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-4">
                    {Object.keys(ROTULO_DO_CAMPO)
                      .filter((campo) => retorno.campos[campo])
                      .map((campo) => (
                        <li key={campo}>{retorno.campos[campo]}</li>
                      ))}
                  </ul>
                  <p className="mt-1">O rascunho foi salvo assim mesmo.</p>
                </AlertDescription>
              </Alert>
            )}
            {retorno?.tipo === 'invalido' && (
              <Alert variant="destructive">
                <CircleAlertIcon aria-hidden="true" />
                <AlertTitle>{retorno.mensagem} O rascunho não foi salvo.</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-4">
                    {Object.entries(retorno.campos).map(([campo, mensagem]) => (
                      <li key={campo}>
                        {ROTULO_DO_CAMPO[campo] ?? campo}: {mensagem}
                      </li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ubs">
                Unidade de Saúde (CSF/UBS)
                <Obrigatorio />
              </Label>
              <Input id="ubs" readOnly value={opcoes.ubs.nome} aria-describedby="ubs-ajuda" className="bg-muted" />
              <p id="ubs-ajuda" className="text-sm text-muted-foreground">
                A UBS da sua Conta.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="esfId">
                Equipe solicitante
                <Obrigatorio />
              </Label>
              <NativeSelect
                id="esfId"
                className="w-full"
                value={valores.esfId ?? ''}
                aria-required
                aria-invalid={invalido('esfId')}
                aria-describedby={descricaoDoErro('esfId') || undefined}
                onChange={(evento) => mudar('esfId', evento.target.value || null)}
              >
                <NativeSelectOption value="">Escolha a eSF</NativeSelectOption>
                {opcoes.esfs.map((esf) => (
                  <NativeSelectOption key={esf.id} value={esf.id}>
                    {esf.nome}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <ErroDoCampo id="esfId-erro" mensagem={erroDe('esfId')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dataDaSolicitacao">
                Data da solicitação
                <Obrigatorio />
              </Label>
              <Input
                id="dataDaSolicitacao"
                type="date"
                value={valores.dataDaSolicitacao ?? ''}
                aria-required
                aria-invalid={invalido('dataDaSolicitacao')}
                aria-describedby={descricaoDoErro('dataDaSolicitacao') || undefined}
                onChange={(evento) => mudar('dataDaSolicitacao', evento.target.value || null)}
              />
              <ErroDoCampo id="dataDaSolicitacao-erro" mensagem={erroDe('dataDaSolicitacao')} />
            </div>

            <div
              role="group"
              aria-labelledby="usuario-rotulo"
              aria-describedby={descricaoDoErro('usuarioSusId') || undefined}
              className="space-y-1.5 md:col-span-2 xl:col-span-1"
            >
              <p id="usuario-rotulo" className="text-sm leading-none font-medium">
                Usuário(a)
                <Obrigatorio />
              </p>
              <div
                className={
                  erroDe('usuarioSusId')
                    ? 'rounded-lg border border-destructive p-2.5 text-sm'
                    : 'rounded-lg border border-input p-2.5 text-sm'
                }
              >
                {usuario ? (
                  <>
                    <p className="font-semibold">
                      {usuario.nome} ({usuario.identificador})
                    </p>
                    <p className="text-muted-foreground">
                      Nascimento: {formatarData(usuario.dataDeNascimento)} · {usuario.municipio}
                    </p>
                  </>
                ) : (
                  <p className="text-muted-foreground">Nenhum Usuário(a) escolhido.</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setDialogo('buscar')}>
                  {usuario ? 'Trocar Usuário(a)' : 'Buscar ou cadastrar Usuário(a)'}
                </Button>
                {usuario && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setDialogo('alterar')}>
                    Alterar dados
                  </Button>
                )}
              </div>
              <ErroDoCampo id="usuarioSusId-erro" mensagem={erroDe('usuarioSusId')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cpfCns">CPF/CNS (opcional)</Label>
              <Input
                id="cpfCns"
                readOnly
                value={usuario?.cpfCns ?? ''}
                placeholder={usuario ? 'Não informado' : ''}
                aria-describedby="cpfCns-ajuda"
                className="bg-muted"
              />
              <p id="cpfCns-ajuda" className="text-sm text-muted-foreground">
                Vem do cadastro do Usuário(a), só mascarado (ex.: 703.XXX.XXX-XX). Mude em "Alterar dados".
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="equipeId">
                Serviço matriciador (área de apoio)
                <Obrigatorio />
              </Label>
              <NativeSelect
                id="equipeId"
                className="w-full"
                value={valores.equipeId ?? ''}
                aria-required
                aria-invalid={invalido('equipeId')}
                aria-describedby={descritoPor('equipeId-ajuda', descricaoDoErro('equipeId'))}
                onChange={(evento) => mudar('equipeId', evento.target.value || null)}
              >
                <NativeSelectOption value="">Escolha a Equipe de matriciamento</NativeSelectOption>
                {opcoes.servicosMatriciadores.map((equipe) => (
                  <NativeSelectOption key={equipe.id} value={equipe.id}>
                    {equipe.nome}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <p id="equipeId-ajuda" className="text-sm text-muted-foreground">
                Equipes de matriciamento ativas da sua Região.
              </p>
              <ErroDoCampo id="equipeId-erro" mensagem={erroDe('equipeId')} />
            </div>
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <fieldset
              aria-describedby={descricaoDoErro('classificacaoDeRisco') || undefined}
              className="space-y-3 rounded-xl border p-4"
            >
              <legend className="px-1 font-semibold">
                Classificação de risco em saúde mental
                <Obrigatorio />
              </legend>
              <RadioGroup
                value={valores.classificacaoDeRisco ?? ''}
                aria-required
                aria-invalid={invalido('classificacaoDeRisco')}
                onValueChange={(valor) => mudar('classificacaoDeRisco', valor as Identificacao['classificacaoDeRisco'])}
                className="flex flex-wrap gap-x-8 gap-y-3"
              >
                {RISCOS.map((risco) => (
                  <div key={risco.valor} className="flex items-center gap-2">
                    <RadioGroupItem id={`risco-${risco.valor}`} value={risco.valor} />
                    <Label htmlFor={`risco-${risco.valor}`} className="text-base font-normal">
                      {risco.rotulo}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
              <ErroDoCampo id="classificacaoDeRisco-erro" mensagem={erroDe('classificacaoDeRisco')} />
            </fieldset>

            <fieldset
              data-lado="equipe"
              aria-describedby={descricaoDoErro('naturezaDoApoio') || undefined}
              className="space-y-3 rounded-xl border bg-accent p-4"
            >
              <legend className="flex items-center gap-2 rounded-md bg-accent px-1 font-semibold text-accent-foreground">
                <UsersRoundIcon aria-hidden="true" className="size-5 shrink-0" />
                <span>
                  Natureza do apoio solicitado
                  <Obrigatorio />
                </span>
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {NATUREZAS.map((natureza) => {
                  const marcada = valores.naturezaDoApoio.includes(natureza.valor)
                  return (
                    <div key={natureza.valor} className="flex items-start gap-2">
                      <Checkbox
                        id={`natureza-${natureza.valor}`}
                        checked={marcada}
                        aria-invalid={invalido('naturezaDoApoio')}
                        className="mt-0.5 bg-background"
                        onCheckedChange={(marcar) =>
                          mudar(
                            'naturezaDoApoio',
                            marcar === true
                              ? [...valores.naturezaDoApoio, natureza.valor]
                              : valores.naturezaDoApoio.filter((valor) => valor !== natureza.valor),
                          )
                        }
                      />
                      <Label htmlFor={`natureza-${natureza.valor}`} className="block text-base">
                        <span className="font-semibold">{natureza.rotulo}</span>
                        <span className="block text-sm font-normal text-foreground">{natureza.detalhe}</span>
                      </Label>
                    </div>
                  )
                })}
              </div>
              <ErroDoCampo id="naturezaDoApoio-erro" mensagem={erroDe('naturezaDoApoio')} />
            </fieldset>
          </div>

          <div className="flex gap-3 rounded-xl border p-4">
            <MessageSquareTextIcon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <TextoComContador
                id="motivo"
                rotulo="Motivo do matriciamento"
                obrigatorio
                ajuda="Descreva a principal demanda e os objetivos do apoio (ex.: discussão do caso, construção de estratégias de cuidado, apoio à organização do trabalho etc.)."
                valor={valores.motivo}
                limite={opcoes.limites.motivo}
                erro={erroDe('motivo')}
                aoMudar={(valor) => mudar('motivo', valor)}
              />
            </div>
          </div>

          <Alert role="note" className="border-warning-soft-foreground/30 bg-warning-soft text-warning-soft-foreground">
            <TriangleAlertIcon aria-hidden="true" />
            <AlertDescription className="text-current">
              <p>
                <strong>Atenção:</strong> A solicitação de apoio matricial não substitui os fluxos de atendimento de
                urgência e emergência em saúde mental, que devem ser seguidos conforme os protocolos da rede.
              </p>
            </AlertDescription>
          </Alert>
        </div>
      </section>

      <p role="status" className={retorno?.tipo === 'salvo' ? 'text-sm font-medium text-success-soft-foreground' : 'sr-only'}>
        {retorno?.tipo === 'salvo' && `Rascunho salvo às ${formatarHora(retorno.em)}.`}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="lg">
          <Link to="/solicitacoes">
            <XIcon aria-hidden="true" />
            Cancelar
          </Link>
        </Button>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" size="lg" onClick={() => salvar(false)}>
            <SaveIcon aria-hidden="true" />
            Salvar rascunho
          </Button>
          <Button type="button" size="lg" onClick={() => salvar(true)}>
            Avançar
            <ArrowRightIcon aria-hidden="true" />
          </Button>
        </div>
      </div>

      <DialogoUsuarioSus
        aberto={dialogo !== null}
        modoInicial={dialogo ?? 'buscar'}
        usuarioAtual={usuario}
        aoFechar={() => setDialogo(null)}
        aoEscolher={(escolhido) => {
          setUsuario(escolhido)
          mudar('usuarioSusId', escolhido.id)
          setDialogo(null)
        }}
      />
    </form>
  )
}
