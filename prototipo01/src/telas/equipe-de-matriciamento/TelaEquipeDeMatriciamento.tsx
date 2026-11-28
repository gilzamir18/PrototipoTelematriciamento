import { CircleAlertIcon, UserMinusIcon, UserPlusIcon, UsersIcon } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { ErroDoServico } from '@/navegacao/ErroDoServico'
import type { Erro } from '@/servico'
import { CATEGORIAS_PROFISSIONAIS } from '@/servico/contas/repositorio'
import type { ComposicaoDaEquipe, IntegranteDaEquipe } from '@/servico/equipe/area'

/**
 * "Equipe de matriciamento" (US 25–29): o Profissional de Referência cria a Equipe do seu CAPS,
 * cria Contas de Matriciador e os remove; o Matriciador consulta a composição. Sem mockup próprio:
 * segue a identidade do lado Equipe (pág. 18) e o card "Equipe de matriciamento" da pág. 22.
 */
export function TelaEquipeDeMatriciamento() {
  const servico = useServico()
  const { sessao, conta } = useSessaoAutenticada()
  // As operações gravam no serviço; a versão só força a tela a ler de novo.
  const [, setVersao] = useState(0)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState<Erro | null>(null)
  const recarregar = (mensagem: string) => {
    setErro(null)
    setAviso(mensagem)
    setVersao((v) => v + 1)
  }

  const minhaEquipe = servico.equipe.minhaEquipe(sessao)
  if (!minhaEquipe.ok) return <ErroDoServico erro={minhaEquipe.erro} />
  const { caps, equipe } = minhaEquipe.dados
  const ehReferencia = conta.perfil === 'PROFISSIONAL_REFERENCIA'

  let conteudo
  if (!equipe) {
    conteudo = ehReferencia ? (
      <CriarEquipe
        nomeDoCaps={caps.nome}
        onCriar={() => {
          const resultado = servico.equipe.criarEquipe(sessao)
          if (resultado.ok) recarregar(`${resultado.dados.nome} criada. Agora adicione os Matriciadores.`)
          else setErro(resultado.erro)
        }}
      />
    ) : (
      <p>Este CAPS ainda não tem Equipe de matriciamento.</p>
    )
  } else {
    const composicao = servico.equipe.composicao(sessao)
    if (!composicao.ok) return <ErroDoServico erro={composicao.erro} />
    conteudo = (
      <Composicao
        composicao={composicao.dados}
        podeGerir={ehReferencia}
        onRemover={(matriciador) => {
          const resultado = servico.equipe.removerMatriciador(sessao, matriciador.contaId)
          if (resultado.ok) recarregar(`${matriciador.nome} foi removido(a) da Equipe. A Conta foi inativada, não apagada.`)
          else setErro(resultado.erro)
        }}
        onCriado={recarregar}
      />
    )
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="titulo-equipe" className="space-y-2 rounded-2xl bg-conteudo-topo p-6 sm:p-8">
        <h1 id="titulo-equipe" className="flex items-center gap-3 text-2xl font-bold text-primary sm:text-3xl">
          <UsersIcon aria-hidden="true" className="size-8 shrink-0" />
          Equipe de matriciamento
        </h1>
        <p className="text-muted-foreground">
          {equipe ? `${equipe.nome}.` : `${caps.nome}.`}{' '}
          {ehReferencia
            ? 'Crie as Contas dos Matriciadores e mantenha a composição da Equipe.'
            : 'Quem faz parte da sua Equipe, com a categoria profissional de cada pessoa.'}
        </p>
      </section>
      <p role="status" className={aviso ? 'rounded-lg bg-success-soft px-3 py-2 text-sm text-success-soft-foreground' : 'sr-only'}>
        {aviso}
      </p>
      {erro && (
        <Alert variant="destructive">
          <CircleAlertIcon aria-hidden="true" />
          <AlertDescription>{erro.mensagem}</AlertDescription>
        </Alert>
      )}
      {conteudo}
    </div>
  )
}

function CriarEquipe({ nomeDoCaps, onCriar }: { nomeDoCaps: string; onCriar: () => void }) {
  return (
    <Card>
      <CardHeader>
        <h2 className="text-xl font-bold">O {nomeDoCaps} ainda não tem Equipe de matriciamento</h2>
        <CardDescription>
          Crie a Equipe para começar a receber Casos das UBS da Região. Cada CAPS tem só uma Equipe ativa.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={onCriar}>
          <UsersIcon aria-hidden="true" />
          Criar Equipe de matriciamento
        </Button>
      </CardContent>
    </Card>
  )
}

function Composicao({
  composicao,
  podeGerir,
  onRemover,
  onCriado,
}: {
  composicao: ComposicaoDaEquipe
  podeGerir: boolean
  onRemover: (matriciador: IntegranteDaEquipe) => void
  onCriado: (mensagem: string) => void
}) {
  const { profissionaisDeReferencia, matriciadores, removidos } = composicao
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <div className="space-y-6">
        <Card role="region" aria-labelledby="titulo-referencia">
          <CardHeader>
            <h2 id="titulo-referencia" className="text-xl font-bold">
              Profissional de Referência
            </h2>
          </CardHeader>
          <CardContent>
            <ListaDeIntegrantes integrantes={profissionaisDeReferencia} vazia="Nenhum Profissional de Referência ativo." />
          </CardContent>
        </Card>
        <Card role="region" aria-labelledby="titulo-matriciadores">
          <CardHeader>
            <h2 id="titulo-matriciadores" className="text-xl font-bold">
              Matriciadores ({matriciadores.length})
            </h2>
          </CardHeader>
          <CardContent>
            <ListaDeIntegrantes
              integrantes={matriciadores}
              vazia="A Equipe ainda não tem Matriciadores."
              acao={podeGerir ? (matriciador) => <Remover matriciador={matriciador} onRemover={onRemover} /> : undefined}
            />
          </CardContent>
        </Card>
        {removidos.length > 0 && (
          <Card role="region" aria-labelledby="titulo-removidos">
            <CardHeader>
              <h2 id="titulo-removidos" className="text-xl font-bold">
                Removidos da Equipe
              </h2>
              <CardDescription>
                As Contas foram inativadas, não apagadas: o que essas pessoas registraram continua com o nome delas.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {removidos.map((removido) => (
                  <li key={removido.contaId} className="py-3 first:pt-0 last:pb-0">
                    <span className="font-medium">{removido.nome}</span>
                    <span className="block text-sm text-muted-foreground">
                      {removido.categoriaProfissional} · {removido.motivo}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
      {podeGerir && <NovoMatriciador onCriado={onCriado} />}
    </div>
  )
}

function ListaDeIntegrantes({
  integrantes,
  vazia,
  acao,
}: {
  integrantes: IntegranteDaEquipe[]
  vazia: string
  acao?: (integrante: IntegranteDaEquipe) => ReactNode
}) {
  if (integrantes.length === 0) return <p className="text-muted-foreground">{vazia}</p>
  return (
    <ul className="divide-y">
      {integrantes.map((integrante) => (
        <li key={integrante.contaId} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <span className="font-medium">{integrante.nome}</span>
            <span className="block text-sm">{integrante.categoriaProfissional}</span>
            <span className="block text-sm break-all text-muted-foreground">{integrante.email}</span>
          </div>
          {acao?.(integrante)}
        </li>
      ))}
    </ul>
  )
}

function Remover({
  matriciador,
  onRemover,
}: {
  matriciador: IntegranteDaEquipe
  onRemover: (matriciador: IntegranteDaEquipe) => void
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" aria-label={`Remover ${matriciador.nome} da Equipe`}>
          <UserMinusIcon aria-hidden="true" />
          Remover
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remover {matriciador.nome} da Equipe?</AlertDialogTitle>
          <AlertDialogDescription>
            A Conta será inativada e a pessoa deixará de entrar. Nada do que ela registrou será apagado.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => onRemover(matriciador)}>Remover da Equipe</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

const VAZIO = { nome: '', email: '', categoriaProfissional: '' }

function NovoMatriciador({ onCriado }: { onCriado: (mensagem: string) => void }) {
  const servico = useServico()
  const { sessao } = useSessaoAutenticada()
  const [dados, setDados] = useState(VAZIO)
  const [erro, setErro] = useState<Erro | null>(null)

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const resultado = servico.equipe.criarMatriciador(sessao, dados)
    if (!resultado.ok) {
      setErro(resultado.erro)
      return
    }
    const { matriciador, senhaInicial } = resultado.dados
    setErro(null)
    setDados(VAZIO)
    onCriado(
      `Conta de ${matriciador.nome} criada e adicionada à Equipe. Ela entra com ${matriciador.email} e a senha inicial ${senhaInicial}.`,
    )
  }

  const erroDo = (campo: keyof typeof VAZIO) => erro?.campos?.[campo]
  const descricao = (campo: keyof typeof VAZIO) => (erroDo(campo) ? `erro-${campo}` : undefined)

  return (
    <Card role="region" aria-labelledby="titulo-novo-matriciador" className="h-fit">
      <CardHeader>
        <h2 id="titulo-novo-matriciador" className="flex items-center gap-2 text-xl font-bold">
          <UserPlusIcon aria-hidden="true" className="size-5 text-primary" />
          Adicionar Matriciador
        </h2>
        <CardDescription>Crie a Conta da pessoa; ela já entra na Equipe.</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={enviar} aria-labelledby="titulo-novo-matriciador" className="space-y-4">
          {erro && (
            <Alert variant="destructive">
              <CircleAlertIcon aria-hidden="true" />
              <AlertDescription>{erro.mensagem}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="matriciador-nome">Nome</Label>
            <Input
              id="matriciador-nome"
              autoComplete="off"
              value={dados.nome}
              onChange={(e) => setDados({ ...dados, nome: e.target.value })}
              aria-invalid={erroDo('nome') ? true : undefined}
              aria-describedby={descricao('nome')}
            />
            <MensagemDoCampo id="erro-nome" mensagem={erroDo('nome')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="matriciador-email">E-mail</Label>
            <Input
              id="matriciador-email"
              type="email"
              autoComplete="off"
              value={dados.email}
              onChange={(e) => setDados({ ...dados, email: e.target.value })}
              aria-invalid={erroDo('email') ? true : undefined}
              aria-describedby={descricao('email')}
            />
            <MensagemDoCampo id="erro-email" mensagem={erroDo('email')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="matriciador-categoria">Categoria profissional</Label>
            <Select
              value={dados.categoriaProfissional}
              onValueChange={(categoriaProfissional) => setDados({ ...dados, categoriaProfissional })}
            >
              <SelectTrigger
                id="matriciador-categoria"
                className="w-full"
                aria-invalid={erroDo('categoriaProfissional') ? true : undefined}
                aria-describedby={descricao('categoriaProfissional')}
              >
                <SelectValue placeholder="Escolha a categoria" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIAS_PROFISSIONAIS.map((categoria) => (
                  <SelectItem key={categoria} value={categoria}>
                    {categoria}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <MensagemDoCampo id="erro-categoriaProfissional" mensagem={erroDo('categoriaProfissional')} />
          </div>
          <Button type="submit" className="w-full">
            <UserPlusIcon aria-hidden="true" />
            Criar Conta e adicionar à Equipe
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function MensagemDoCampo({ id, mensagem }: { id: string; mensagem?: string }) {
  if (!mensagem) return null
  return (
    <p id={id} className="text-sm text-destructive">
      {mensagem}
    </p>
  )
}
