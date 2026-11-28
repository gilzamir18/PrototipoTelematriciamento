import { MapPinIcon, PlusIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Erro } from '@/servico'
import type { RegiaoCadastrada } from '@/servico/organizacao/cadastros'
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

type Edicao = { modo: 'cadastrar' } | { modo: 'alterar'; regiao: RegiaoCadastrada }

/** Cadastrar, consultar, alterar e inativar Regiões (US 14, 18, 20). Só o Administrador do sistema. */
export function TelaRegioes() {
  const servico = useServico()
  const { sessao } = useSessaoAutenticada()
  const [aviso, setAviso] = useState<string | null>(null)
  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [inativando, setInativando] = useState<RegiaoCadastrada | null>(null)

  const resultado = servico.organizacao.listarRegioes(sessao)
  if (!resultado.ok) return <ErroDoServico erro={resultado.erro} />

  return (
    <div className="space-y-6">
      <CabecalhoDoCadastro
        titulo="Regiões"
        descricao="Territórios que agrupam as UBS e os CAPS. Região já usada é inativada, nunca excluída."
        acao={
          <Button onClick={() => setEdicao({ modo: 'cadastrar' })}>
            <PlusIcon aria-hidden="true" />
            Cadastrar Região
          </Button>
        }
      />
      <AvisoDoCadastro aviso={aviso} />
      <Card>
        <CardContent>
          <ul className="divide-y">
            {resultado.dados.map((regiao) => (
              <li key={regiao.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-semibold">
                    <MapPinIcon aria-hidden="true" className="size-4 text-primary" />
                    {regiao.nome}
                    <EstadoDoCadastro ativa={regiao.ativa} />
                  </span>
                  <span className="block text-sm">
                    {regiao.unidadesAtivas === 1
                      ? '1 Unidade de Saúde ativa'
                      : `${regiao.unidadesAtivas} Unidades de Saúde ativas`}
                  </span>
                  <TextoDaUltimaAlteracao alteracao={regiao.ultimaAlteracao} />
                </div>
                <AcoesDoRegistro
                  nome={regiao.nome}
                  ativa={regiao.ativa}
                  onAlterar={() => setEdicao({ modo: 'alterar', regiao })}
                  onInativar={() => setInativando(regiao)}
                />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {edicao && (
        <FormularioDaRegiao
          edicao={edicao}
          onFechar={() => setEdicao(null)}
          onSalvar={(nome) => {
            const salvo =
              edicao.modo === 'cadastrar'
                ? servico.organizacao.cadastrarRegiao(sessao, { nome })
                : servico.organizacao.alterarRegiao(sessao, edicao.regiao.id, { nome })
            if (salvo.ok) {
              setEdicao(null)
              setAviso(`Região ${edicao.modo === 'cadastrar' ? 'cadastrada' : 'alterada'}: ${salvo.dados.nome}.`)
            }
            return salvo
          }}
        />
      )}

      {inativando && (
        <ConfirmarInativacao
          nome={inativando.nome}
          explicacao="A Região continua cadastrada, marcada como inativa, e deixa de aparecer no panorama da rede e na escolha de Região das Unidades de Saúde. Nada é excluído."
          onCancelar={() => setInativando(null)}
          onConfirmar={() => {
            const inativada = servico.organizacao.inativarRegiao(sessao, inativando.id)
            if (inativada.ok) {
              setInativando(null)
              setAviso(`Região inativada: ${inativada.dados.nome}.`)
            }
            return inativada
          }}
        />
      )}
    </div>
  )
}

function FormularioDaRegiao({
  edicao,
  onFechar,
  onSalvar,
}: {
  edicao: Edicao
  onFechar: () => void
  onSalvar: (nome: string) => { ok: true } | { ok: false; erro: Erro }
}) {
  const [nome, setNome] = useState(edicao.modo === 'alterar' ? edicao.regiao.nome : '')
  const [erro, setErro] = useState<Erro | null>(null)
  useFocoNoPrimeiroErro(erro, { nome: 'regiao-nome' })
  const titulo = edicao.modo === 'cadastrar' ? 'Cadastrar Região' : 'Alterar Região'

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const salvo = onSalvar(nome)
    setErro(salvo.ok ? null : salvo.erro)
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>Campos com * são obrigatórios.</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={enviar} className="space-y-4">
          {erro && <MensagemDeErro mensagem={erro.mensagem} />}
          <div className="space-y-1.5">
            <Label htmlFor="regiao-nome">
              Nome <Obrigatorio />
            </Label>
            <Input
              id="regiao-nome"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              autoComplete="off"
              {...atributosDoCampo('erro-regiao-nome', erro?.campos?.nome)}
            />
            <ErroDoCampo id="erro-regiao-nome" mensagem={erro?.campos?.nome} />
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
