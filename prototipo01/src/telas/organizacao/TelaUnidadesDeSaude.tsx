import { Building2Icon, HouseIcon, PlusIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Erro } from '@/servico'
import type {
  DadosDaUnidadeDeSaude,
  RegiaoCadastrada,
  UnidadeDeSaudeCadastrada,
} from '@/servico/organizacao/cadastros'
import {
  AcoesDoRegistro,
  AvisoDoCadastro,
  CabecalhoDoCadastro,
  ConfirmarInativacao,
  ErroDoCampo,
  EstadoDoCadastro,
  MensagemDeErro,
  Obrigatorio,
  TextoDaUltimaAlteracao,
} from './componentes'
import { atributosDoCampo, useFocoNoPrimeiroErro } from './formulario'

type Edicao = { modo: 'cadastrar' } | { modo: 'alterar'; unidade: UnidadeDeSaudeCadastrada }

const TIPOS = [
  { valor: 'UBS', rotulo: 'UBS' },
  { valor: 'CAPS', rotulo: 'CAPS' },
]

const TIPOS_DE_CAPS = [
  { valor: 'GERAL', rotulo: 'CAPS Geral' },
  { valor: 'AD', rotulo: 'CAPS AD' },
  { valor: 'I', rotulo: 'CAPS i' },
]

/**
 * Cadastrar, consultar, alterar e inativar UBS e CAPS, cada um vinculado a uma Região
 * (US 15, 18, 20; RN01). Só o Administrador do sistema.
 */
export function TelaUnidadesDeSaude() {
  const servico = useServico()
  const { sessao } = useSessaoAutenticada()
  const [aviso, setAviso] = useState<string | null>(null)
  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [inativando, setInativando] = useState<UnidadeDeSaudeCadastrada | null>(null)

  const unidades = servico.organizacao.listarUnidadesDeSaude(sessao)
  if (!unidades.ok) return <ErroDoServico erro={unidades.erro} />
  const regioes = servico.organizacao.listarRegioes(sessao)
  if (!regioes.ok) return <ErroDoServico erro={regioes.erro} />
  const comUnidades = regioes.dados.filter((regiao) => unidades.dados.some((u) => u.regiao.id === regiao.id))

  return (
    <div className="space-y-6">
      <CabecalhoDoCadastro
        titulo="Unidades de Saúde"
        descricao="UBS e CAPS de cada Região. Unidade de Saúde já usada é inativada, nunca excluída."
        acao={
          <Button onClick={() => setEdicao({ modo: 'cadastrar' })}>
            <PlusIcon aria-hidden="true" />
            Cadastrar Unidade de Saúde
          </Button>
        }
      />
      <AvisoDoCadastro aviso={aviso} />
      <div className="grid gap-6 xl:grid-cols-2">
        {comUnidades.map((regiao) => (
          <Card key={regiao.id} role="region" aria-labelledby={`unidades-${regiao.id}`}>
            <CardHeader>
              <h2 id={`unidades-${regiao.id}`} className="flex flex-wrap items-center gap-2 text-xl font-bold">
                {regiao.nome}
                {!regiao.ativa && <EstadoDoCadastro ativa={false} />}
              </h2>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {unidades.dados
                  .filter((unidade) => unidade.regiao.id === regiao.id)
                  .map((unidade) => (
                    <ItemDaUnidade
                      key={unidade.id}
                      unidade={unidade}
                      onAlterar={() => setEdicao({ modo: 'alterar', unidade })}
                      onInativar={() => setInativando(unidade)}
                    />
                  ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      {edicao && (
        <FormularioDaUnidade
          edicao={edicao}
          regioes={regioes.dados}
          onFechar={() => setEdicao(null)}
          onSalvar={(dados) => {
            const salvo =
              edicao.modo === 'cadastrar'
                ? servico.organizacao.cadastrarUnidadeDeSaude(sessao, dados)
                : servico.organizacao.alterarUnidadeDeSaude(sessao, edicao.unidade.id, dados)
            if (salvo.ok) {
              setEdicao(null)
              setAviso(
                `Unidade de Saúde ${edicao.modo === 'cadastrar' ? 'cadastrada' : 'alterada'}: ${salvo.dados.nome}.`,
              )
            }
            return salvo
          }}
        />
      )}

      {inativando && (
        <ConfirmarInativacao
          nome={inativando.nome}
          explicacao="A Unidade de Saúde continua cadastrada, marcada como inativa, com o que já foi registrado nela. Ela deixa de aparecer no panorama da rede. Nada é excluído."
          onCancelar={() => setInativando(null)}
          onConfirmar={() => {
            const inativada = servico.organizacao.inativarUnidadeDeSaude(sessao, inativando.id)
            if (inativada.ok) {
              setInativando(null)
              setAviso(`Unidade de Saúde inativada: ${inativada.dados.nome}.`)
            }
            return inativada
          }}
        />
      )}
    </div>
  )
}

function ItemDaUnidade({
  unidade,
  onAlterar,
  onInativar,
}: {
  unidade: UnidadeDeSaudeCadastrada
  onAlterar: () => void
  onInativar: () => void
}) {
  const Icone = unidade.tipo === 'UBS' ? HouseIcon : Building2Icon
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 font-semibold">
          <Icone aria-hidden="true" className="size-4 text-primary" />
          {unidade.nome}
          <Badge variant="secondary">{unidade.tipoRotulo}</Badge>
          <EstadoDoCadastro ativa={unidade.ativa} />
        </span>
        <TextoDaUltimaAlteracao alteracao={unidade.ultimaAlteracao} />
      </div>
      <AcoesDoRegistro nome={unidade.nome} ativa={unidade.ativa} onAlterar={onAlterar} onInativar={onInativar} />
    </li>
  )
}

/** Para cada campo do serviço, o elemento que recebe o foco quando ele tem erro (na ordem do formulário). */
const FOCO_DO_CAMPO = {
  nome: 'unidade-nome',
  tipo: 'unidade-tipo-UBS',
  tipoCaps: 'unidade-tipo-caps-GERAL',
  regiaoId: 'unidade-regiao',
}

function FormularioDaUnidade({
  edicao,
  regioes,
  onFechar,
  onSalvar,
}: {
  edicao: Edicao
  regioes: RegiaoCadastrada[]
  onFechar: () => void
  onSalvar: (dados: DadosDaUnidadeDeSaude) => { ok: true } | { ok: false; erro: Erro }
}) {
  const atual = edicao.modo === 'alterar' ? edicao.unidade : null
  const [dados, setDados] = useState<DadosDaUnidadeDeSaude>({
    nome: atual?.nome ?? '',
    tipo: atual?.tipo ?? '',
    tipoCaps: atual?.tipoCaps ?? '',
    regiaoId: atual?.regiao.id ?? '',
  })
  const [erro, setErro] = useState<Erro | null>(null)
  useFocoNoPrimeiroErro(erro, FOCO_DO_CAMPO)
  const campo = (nome: keyof DadosDaUnidadeDeSaude) => erro?.campos?.[nome]
  const mudar = (mudanca: Partial<DadosDaUnidadeDeSaude>) => setDados((anteriores) => ({ ...anteriores, ...mudanca }))
  // Regiões ativas, e a atual da Unidade de Saúde, se estiver inativa (pode continuar nela).
  const opcoes = regioes.filter((regiao) => regiao.ativa || regiao.id === atual?.regiao.id)

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const salvo = onSalvar({ ...dados, tipoCaps: dados.tipo === 'CAPS' ? dados.tipoCaps : undefined })
    setErro(salvo.ok ? null : salvo.erro)
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{atual ? 'Alterar Unidade de Saúde' : 'Cadastrar Unidade de Saúde'}</DialogTitle>
          <DialogDescription>Campos com * são obrigatórios.</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={enviar} className="space-y-5">
          {erro && <MensagemDeErro mensagem={erro.mensagem} />}

          <div className="space-y-1.5">
            <Label htmlFor="unidade-nome">
              Nome <Obrigatorio />
            </Label>
            <Input
              id="unidade-nome"
              required
              autoComplete="off"
              value={dados.nome}
              onChange={(e) => mudar({ nome: e.target.value })}
              {...atributosDoCampo('erro-unidade-nome', campo('nome'))}
            />
            <ErroDoCampo id="erro-unidade-nome" mensagem={campo('nome')} />
          </div>

          <div className="space-y-2">
            <p id="rotulo-unidade-tipo" className="text-sm font-medium">
              Tipo <Obrigatorio />
            </p>
            <RadioGroup
              aria-labelledby="rotulo-unidade-tipo"
              required
              disabled={atual !== null}
              value={dados.tipo}
              onValueChange={(tipo) => mudar({ tipo })}
              className="flex flex-wrap gap-6"
              aria-invalid={campo('tipo') ? true : undefined}
              aria-describedby={atual ? 'ajuda-unidade-tipo' : campo('tipo') ? 'erro-unidade-tipo' : undefined}
            >
              {TIPOS.map((tipo) => (
                <div key={tipo.valor} className="flex items-center gap-2">
                  <RadioGroupItem id={`unidade-tipo-${tipo.valor}`} value={tipo.valor} />
                  <Label htmlFor={`unidade-tipo-${tipo.valor}`}>{tipo.rotulo}</Label>
                </div>
              ))}
            </RadioGroup>
            {atual && (
              <p id="ajuda-unidade-tipo" className="text-sm text-muted-foreground">
                O tipo não muda depois do cadastro.
              </p>
            )}
            <ErroDoCampo id="erro-unidade-tipo" mensagem={campo('tipo')} />
          </div>

          {dados.tipo === 'CAPS' && (
            <div className="space-y-2">
              <p id="rotulo-unidade-tipo-caps" className="text-sm font-medium">
                Tipo de CAPS <Obrigatorio />
              </p>
              <RadioGroup
                aria-labelledby="rotulo-unidade-tipo-caps"
                required
                value={dados.tipoCaps}
                onValueChange={(tipoCaps) => mudar({ tipoCaps })}
                className="flex flex-wrap gap-6"
                {...atributosDoCampo('erro-unidade-tipo-caps', campo('tipoCaps'))}
              >
                {TIPOS_DE_CAPS.map((tipo) => (
                  <div key={tipo.valor} className="flex items-center gap-2">
                    <RadioGroupItem id={`unidade-tipo-caps-${tipo.valor}`} value={tipo.valor} />
                    <Label htmlFor={`unidade-tipo-caps-${tipo.valor}`}>{tipo.rotulo}</Label>
                  </div>
                ))}
              </RadioGroup>
              <ErroDoCampo id="erro-unidade-tipo-caps" mensagem={campo('tipoCaps')} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="unidade-regiao">
              Região <Obrigatorio />
            </Label>
            <NativeSelect
              id="unidade-regiao"
              required
              className="w-full"
              value={dados.regiaoId}
              onChange={(e) => mudar({ regiaoId: e.target.value })}
              {...atributosDoCampo('erro-unidade-regiao', campo('regiaoId'))}
            >
              <NativeSelectOption value="">Escolha a Região</NativeSelectOption>
              {opcoes.map((regiao) => (
                <NativeSelectOption key={regiao.id} value={regiao.id}>
                  {regiao.ativa ? regiao.nome : `${regiao.nome} (inativa)`}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <ErroDoCampo id="erro-unidade-regiao" mensagem={campo('regiaoId')} />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit">Salvar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
