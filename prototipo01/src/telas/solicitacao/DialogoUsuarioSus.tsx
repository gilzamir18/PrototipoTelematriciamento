import { CircleAlertIcon, SearchIcon, UserPlusIcon } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useServico } from '@/contexto-servico'
import { useSessaoAutenticada } from '@/contexto-sessao'
import { CODIGOS_DO_USUARIO_SUS, type FichaDoUsuarioSus } from '@/servico/usuario-sus/area'
import type { Erro } from '@/servico'
import { descritoPor, ErroDoCampo, Obrigatorio } from './campos'
import { formatarData } from './formato'

type Modo = 'buscar' | 'cadastrar' | 'alterar'

/**
 * Campo "Usuário(a)" da etapa 1 (US 33–38): busca por nome, data de nascimento ou identificador;
 * cadastro ali mesmo; aviso de possível duplicidade com a opção de continuar; alteração dos dados.
 */
export function DialogoUsuarioSus({
  aberto,
  modoInicial,
  usuarioAtual,
  aoFechar,
  aoEscolher,
}: {
  aberto: boolean
  modoInicial: Modo
  usuarioAtual: FichaDoUsuarioSus | null
  aoFechar: () => void
  aoEscolher: (usuario: FichaDoUsuarioSus) => void
}) {
  return (
    <Dialog open={aberto} onOpenChange={(abrir) => !abrir && aoFechar()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        {aberto && (
          <ConteudoDoDialogo
            modoInicial={modoInicial}
            usuarioAtual={usuarioAtual}
            aoEscolher={aoEscolher}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ConteudoDoDialogo({
  modoInicial,
  usuarioAtual,
  aoEscolher,
}: {
  modoInicial: Modo
  usuarioAtual: FichaDoUsuarioSus | null
  aoEscolher: (usuario: FichaDoUsuarioSus) => void
}) {
  const [modo, setModo] = useState<Modo>(modoInicial)
  const [termo, setTermo] = useState('')

  const descricao = {
    buscar: 'Busque por nome, data de nascimento ou identificador local. Se não encontrar, cadastre.',
    cadastrar: 'Cadastre o Usuário do SUS. O identificador local (US-000123) é gerado pelo sistema.',
    alterar: `Altere os dados de ${usuarioAtual?.nome ?? ''} (${usuarioAtual?.identificador ?? ''}).`,
  }[modo]

  return (
    <>
      <DialogHeader>
        <DialogTitle>Usuário(a) da Solicitação</DialogTitle>
        <DialogDescription>{descricao}</DialogDescription>
      </DialogHeader>
      {modo === 'buscar' ? (
        <Busca termo={termo} aoMudarTermo={setTermo} aoEscolher={aoEscolher} aoCadastrar={() => setModo('cadastrar')} />
      ) : (
        <FormularioDoUsuarioSus
          usuario={modo === 'alterar' ? usuarioAtual : null}
          nomeInicial={modo === 'cadastrar' && !/\d/.test(termo) ? termo.trim() : ''}
          aoSalvar={aoEscolher}
          aoVoltar={modo === 'cadastrar' ? () => setModo('buscar') : undefined}
        />
      )}
    </>
  )
}

function Busca({
  termo,
  aoMudarTermo,
  aoEscolher,
  aoCadastrar,
}: {
  termo: string
  aoMudarTermo: (termo: string) => void
  aoEscolher: (usuario: FichaDoUsuarioSus) => void
  aoCadastrar: () => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const resultado = servico.usuarioSus.buscar(sessao, termo)
  const encontrados = resultado.ok ? resultado.dados : []
  const buscou = termo.trim().length >= 2

  let situacao = 'Digite pelo menos 2 caracteres para buscar.'
  if (!resultado.ok) situacao = resultado.erro.mensagem
  else if (buscou && encontrados.length === 0) situacao = 'Nenhum Usuário do SUS encontrado.'
  else if (buscou) {
    situacao = `${encontrados.length} ${encontrados.length === 1 ? 'Usuário do SUS encontrado' : 'Usuários do SUS encontrados'}.`
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="busca-usuario">Buscar por nome, data de nascimento (DD/MM/AAAA) ou identificador</Label>
        <div className="relative">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="busca-usuario"
            type="search"
            autoComplete="off"
            className="pl-8"
            value={termo}
            onChange={(evento) => aoMudarTermo(evento.target.value)}
            aria-describedby="situacao-da-busca"
          />
        </div>
        <p id="situacao-da-busca" role="status" className="text-sm text-muted-foreground">
          {situacao}
        </p>
      </div>
      {encontrados.length > 0 && (
        <ul aria-label="Usuários do SUS encontrados" className="divide-y rounded-lg border">
          {encontrados.map((usuario) => (
            <li key={usuario.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {usuario.nome} ({usuario.identificador})
                </p>
                <p className="text-sm text-muted-foreground">
                  Nascimento: {formatarData(usuario.dataDeNascimento)} · {usuario.municipio}
                  {usuario.cpfCns && ` · CPF/CNS ${usuario.cpfCns}`}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => aoEscolher(usuario)}>
                Escolher<span className="sr-only"> {usuario.nome} ({usuario.identificador})</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button type="button" variant="outline" onClick={aoCadastrar}>
        <UserPlusIcon aria-hidden="true" />
        Cadastrar novo Usuário do SUS
      </Button>
    </div>
  )
}

function FormularioDoUsuarioSus({
  usuario,
  nomeInicial,
  aoSalvar,
  aoVoltar,
}: {
  /** `null` para cadastrar; o Usuário do SUS para alterar. */
  usuario: FichaDoUsuarioSus | null
  nomeInicial: string
  aoSalvar: (usuario: FichaDoUsuarioSus) => void
  aoVoltar?: () => void
}) {
  const { sessao } = useSessaoAutenticada()
  const servico = useServico()
  const prefixo = useId()
  const [nome, setNome] = useState(usuario?.nome ?? nomeInicial)
  const [dataDeNascimento, setDataDeNascimento] = useState(usuario?.dataDeNascimento ?? '')
  const [municipio, setMunicipio] = useState(usuario?.municipio ?? '')
  const [cpfCns, setCpfCns] = useState(usuario?.cpfCns ?? '')
  const [erro, setErro] = useState<Erro | null>(null)

  function salvar(confirmarDuplicidade: boolean) {
    const dados = { nome, dataDeNascimento, municipio, cpfCns }
    const resultado = usuario
      ? servico.usuarioSus.alterar(sessao, usuario.id, dados, { confirmarDuplicidade })
      : servico.usuarioSus.cadastrar(sessao, dados, { confirmarDuplicidade })
    if (resultado.ok) aoSalvar(resultado.dados)
    else setErro(resultado.erro)
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    salvar(false)
  }

  const duplicidade = erro?.codigo === CODIGOS_DO_USUARIO_SUS.POSSIVEL_DUPLICIDADE
  const erroDe = (campo: string) => erro?.campos?.[campo]
  const id = (campo: string) => `${prefixo}-${campo}`

  const campo = (
    nomeDoCampo: string,
    rotulo: string,
    valor: string,
    aoMudar: (valor: string) => void,
    opcoes: { tipo?: string; obrigatorio?: boolean; ajuda?: string; maximo?: number; autoComplete?: string } = {},
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={id(nomeDoCampo)}>
        {rotulo}
        {opcoes.obrigatorio && <Obrigatorio />}
      </Label>
      {opcoes.ajuda && (
        <p id={id(`${nomeDoCampo}-ajuda`)} className="text-sm text-muted-foreground">
          {opcoes.ajuda}
        </p>
      )}
      <Input
        id={id(nomeDoCampo)}
        type={opcoes.tipo ?? 'text'}
        value={valor}
        maxLength={opcoes.maximo}
        autoComplete={opcoes.autoComplete ?? 'off'}
        aria-required={opcoes.obrigatorio || undefined}
        aria-invalid={erroDe(nomeDoCampo) ? true : undefined}
        aria-describedby={descritoPor(
          opcoes.ajuda && id(`${nomeDoCampo}-ajuda`),
          erroDe(nomeDoCampo) && id(`${nomeDoCampo}-erro`),
        )}
        onChange={(evento) => aoMudar(evento.target.value)}
      />
      <ErroDoCampo id={id(`${nomeDoCampo}-erro`)} mensagem={erroDe(nomeDoCampo)} />
    </div>
  )

  return (
    <form noValidate onSubmit={enviar} className="space-y-4">
      {erro && !erro.campos && (
        <Alert variant={duplicidade ? 'default' : 'destructive'} className={duplicidade ? 'bg-warning-soft text-warning-soft-foreground' : undefined}>
          <CircleAlertIcon aria-hidden="true" />
          <AlertTitle>{duplicidade ? 'Possível duplicidade' : 'Não foi possível salvar'}</AlertTitle>
          <AlertDescription className="text-current">
            <p>{erro.mensagem}</p>
            {duplicidade && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => salvar(true)}>
                  {usuario ? 'Salvar mesmo assim' : 'Cadastrar mesmo assim'}
                </Button>
                {aoVoltar && (
                  <Button type="button" size="sm" variant="outline" onClick={aoVoltar}>
                    Voltar à busca
                  </Button>
                )}
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}
      {erro?.campos && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {erro.mensagem}
        </p>
      )}
      {campo('nome', 'Nome completo', nome, setNome, { obrigatorio: true, maximo: 120 })}
      <div className="grid gap-4 sm:grid-cols-2">
        {campo('dataDeNascimento', 'Data de nascimento', dataDeNascimento, setDataDeNascimento, {
          tipo: 'date',
          obrigatorio: true,
        })}
        {campo('municipio', 'Município de residência', municipio, setMunicipio, { obrigatorio: true, maximo: 80 })}
      </div>
      {campo('cpfCns', 'CPF/CNS (opcional)', cpfCns, setCpfCns, {
        ajuda: 'Só os três primeiros dígitos, completados com X: 703.XXX.XXX-XX (CPF) ou 898 XXXX XXXX XXXX (CNS).',
        maximo: 18,
      })}
      <div className="flex flex-wrap justify-end gap-2">
        {aoVoltar && (
          <Button type="button" variant="outline" onClick={aoVoltar}>
            Voltar à busca
          </Button>
        )}
        <Button type="submit">{usuario ? 'Salvar alterações' : 'Cadastrar e usar na Solicitação'}</Button>
      </div>
    </form>
  )
}
